import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { storage } from '../storage';
import { authRateLimit } from '../middleware/security';
import { validate } from '../validation';
import { z } from 'zod';
import { SecureSessionManager } from '../sessionStorage';
import { AuditService } from '../services/auditService';

const router = Router();

// Helper function to add delay to prevent timing attacks
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Portal login endpoint
router.post('/api/portal/login', authRateLimit, validate(z.object({
  uuid: z.string().min(1, 'UUID is required'),
  password: z.string().min(1, 'Password is required')
})), async (req, res) => {
  try {
    const { uuid, password } = req.body;
    
    // Get user by UUID (including password fields for auth)
    const user = await storage.getUserByUuid(uuid);
    if (!user) {
      // Don't reveal if UUID exists
      await delay(1000); // Prevent timing attacks
      
      // Log failed login attempt
      await AuditService.logAuthenticationEvent(
        'unknown',
        'login_failed',
        false,
        req.ip || req.realIP,
        req.headers['user-agent'],
        { uuid, reason: 'User not found' }
      );
      
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // Check if account is locked
    if (user.lockedUntil && new Date() < user.lockedUntil) {
      const now = new Date();
      const timeRemaining = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / (1000 * 60)); // minutes
      return res.status(429).json({ 
        message: `Account temporarily locked. Try again in ${timeRemaining} minutes.`,
        lockedUntil: user.lockedUntil,
        timeRemainingMinutes: timeRemaining
      });
    }
    
    // Check if password is required but not set
    if (user.requirePassword && !user.passwordHash) {
      return res.status(401).json({ 
        message: 'Password required but not set. Please contact support.' 
      });
    }
    
    // If no password required, allow access
    if (!user.requirePassword) {
      // Create database session for the authenticated user
      const sessionManager = new SecureSessionManager();
      const sessionId = await sessionManager.createSession(user.id, {
        userId: user.id,
        uuid: user.uuid,
        loginTime: new Date(),
        expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000), // 8 hours from now
        requiresPasswordChange: false,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip || req.realIP
      });
      
      const sessionToken = jwt.sign(
        { 
          userId: user.id,
          uuid: user.uuid,
          sessionId: sessionId,
          requiresPasswordChange: false
        },
        process.env.JWT_SECRET || 'fallback-secret',
        { expiresIn: '8h' }
      );
      
      return res.json({
        token: sessionToken,
        sessionId: sessionId,
        requiresPasswordChange: false,
        userId: user.id,
        uuid: user.uuid,
        expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
        user: {
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified
        }
      });
    }
    
    // Verify password
    const validPassword = await bcrypt.compare(password, user.passwordHash!);
    if (!validPassword) {
      // Increment failed attempts
      await storage.incrementFailedAttempts(user.id);
      
      // Lock account after 5 failed attempts
      if ((user.failedAttempts || 0) >= 4) {
        const lockUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
        await storage.lockAccount(user.id, lockUntil);
        
        // Log account lockout
        await AuditService.logSecurityEvent({
          userId: user.id,
          action: 'account_locked',
          resource: 'user_account',
          ipAddress: req.ip || req.realIP,
          userAgent: req.headers['user-agent'],
          metadata: {
            reason: 'Multiple failed login attempts',
            failedAttempts: (user.failedAttempts || 0) + 1,
            lockUntil: lockUntil.toISOString()
          }
        });
        
        const now = new Date();
        const timeRemaining = Math.ceil((lockUntil.getTime() - now.getTime()) / (1000 * 60)); // minutes
        return res.status(429).json({ 
          message: `Account locked due to multiple failed attempts. Try again in ${timeRemaining} minutes.`,
          lockedUntil: lockUntil,
          timeRemainingMinutes: timeRemaining
        });
      }
      
      // Log failed password attempt
      await AuditService.logAuthenticationEvent(
        user.id,
        'login_failed',
        false,
        req.ip || req.realIP,
        req.headers['user-agent'],
        { 
          reason: 'Invalid password',
          failedAttempts: (user.failedAttempts || 0) + 1,
          attemptsRemaining: 5 - ((user.failedAttempts || 0) + 1)
        }
      );
      
      const attemptsRemaining = 5 - ((user.failedAttempts || 0) + 1);
      return res.status(401).json({ 
        message: `Invalid credentials. ${attemptsRemaining} attempts remaining before account lockout.`,
        attemptsRemaining,
        failedAttempts: (user.failedAttempts || 0) + 1
      });
    }
    
    // Reset failed attempts on successful login
    await storage.resetFailedAttempts(user.id);
    
    // Log successful login
    await AuditService.logAuthenticationEvent(
      user.id,
      'login',
      true,
      req.ip || req.realIP,
      req.headers['user-agent'],
      { 
        sessionDuration: '8h',
        requiresPasswordChange: !user.passwordSet
      }
    );
    
    // Create database session for the authenticated user
    const sessionManager = new SecureSessionManager();
    const sessionId = await sessionManager.createSession(user.id, {
      userId: user.id,
      uuid: user.uuid,
      loginTime: new Date(),
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000), // 8 hours from now
      requiresPasswordChange: !user.passwordSet,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip || req.realIP
    });
    
    // Generate session token
    const sessionToken = jwt.sign(
      { 
        userId: user.id,
        uuid: user.uuid,
        sessionId: sessionId,
        requiresPasswordChange: !user.passwordSet
      },
      process.env.JWT_SECRET || 'fallback-secret',
      { expiresIn: '8h' }
    );
    
    res.json({
      token: sessionToken,
      sessionId: sessionId,
      requiresPasswordChange: !user.passwordSet,
      userId: user.id,
      uuid: user.uuid,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      user: {
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified
      }
    });
  } catch (error) {
    console.error('Portal login error:', error);
    res.status(500).json({ message: 'Login failed' });
  }
});

// Password change endpoint
router.post('/api/portal/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword, token } = req.body;
    
    if (!token) {
      return res.status(401).json({ message: 'Authentication token required' });
    }
    
    // Verify token
    let decoded: any;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    } catch (jwtError) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    
    const userId = decoded.userId;
    // Validate new password strength
    const passwordErrors = validatePassword(newPassword);
    if (passwordErrors.length > 0) {
      return res.status(400).json({ 
        message: 'Password does not meet requirements',
        errors: passwordErrors
      });
    }
    
    // Get user and verify current password
    const user = await storage.getUser(userId);
    console.log(user,"user");
    if (!user || !user.passwordHash) {
      // Log failed password change attempt
      await AuditService.logAuthenticationEvent(
        userId,
        'password_change',
        false,
        req.ip || req.realIP,
        req.headers['user-agent'],
        { reason: 'User not found or no password set' }
      );
      
      return res.status(404).json({ message: 'User not found or no password set' });
    }
    
    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) {
      // Log failed password change attempt
      await AuditService.logAuthenticationEvent(
        userId,
        'password_change',
        false,
        req.ip || req.realIP,
        req.headers['user-agent'],
        { reason: 'Current password is incorrect' }
      );
      
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    // Hash and save new password
    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    await storage.updatePassword(userId, newPasswordHash, true);
    
    // Log successful password change
    await AuditService.logAuthenticationEvent(
      userId,
      'password_change',
      true,
      req.ip || req.realIP,
      req.headers['user-agent'],
      { 
        passwordChangedAt: new Date().toISOString(),
        passwordSet: true
      }
    );
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ message: 'Failed to change password' });
  }
});

// Token verification endpoint
router.post('/api/portal/verify', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(401).json({ message: 'Token required' });
    }
    
    // Verify token
    let decoded: any;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    } catch (jwtError) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    
    // Get user info
    const user = await storage.getUser(decoded.userId);
    if (!user) {
      // Log failed token verification
      await AuditService.logSecurityEvent({
        userId: decoded.userId,
        action: 'token_verification_failed',
        resource: 'user_account',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { reason: 'User not found' }
      });
      
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Log successful token verification
    await AuditService.logSecurityEvent({
      userId: user.id,
      action: 'token_verification',
      resource: 'user_account',
      ipAddress: req.ip || req.realIP,
      userAgent: req.headers['user-agent'],
      metadata: { 
        requiresPasswordChange: !user.passwordSet,
        verificationTime: new Date().toISOString()
      }
    });
    
    res.json({
      valid: true,
      requiresPasswordChange: !user.passwordSet,
      user: {
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified
      }
    });
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(500).json({ message: 'Verification failed' });
  }
});

// Password validation
function validatePassword(password: string): string[] {
  const errors: string[] = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (!/[!@#$%^&*]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return errors;
}

// Logout endpoint
router.post('/api/portal/logout', validate(z.object({
  sessionId: z.string().min(1, 'Session ID is required')
})), async (req, res) => {
  try {
    const { sessionId } = req.body;
    
    if (sessionId) {
      const sessionManager = new SecureSessionManager();
      
      // Get session info before deletion for audit logging
      const session = await sessionManager.getSession(sessionId);
      
      await sessionManager.deleteSession(sessionId);
      
      // Log logout event
      if (session) {
        await AuditService.logAuthenticationEvent(
          session.userId,
          'logout',
          true,
          req.ip || req.realIP,
          req.headers['user-agent'],
          { 
            sessionId,
            logoutTime: new Date().toISOString()
          }
        );
      }
    }
    
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Logout failed' });
  }
});

// Session validation endpoint
router.post('/api/portal/validate-session', validate(z.object({
  sessionId: z.string().min(1, 'Session ID is required')
})), async (req, res) => {
  try {
    const { sessionId } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ message: 'Session ID required' });
    }
    
    const sessionManager = new SecureSessionManager();
    const session = await sessionManager.getSession(sessionId);
    
    if (!session) {
      // Log invalid session validation attempt
      await AuditService.logSecurityEvent({
        action: 'session_validation_failed',
        resource: 'user_session',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          sessionId,
          reason: 'Session not found'
        }
      });
      
      return res.status(401).json({ message: 'Invalid or expired session' });
    }
    
    // Check if session has expired
    if (session.expiresAt && new Date(session.expiresAt) <= new Date()) {
      // Delete expired session
      await sessionManager.deleteSession(sessionId);
      
      // Log expired session validation
      await AuditService.logSecurityEvent({
        userId: session.userId,
        action: 'session_expired',
        resource: 'user_session',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          sessionId,
          reason: 'Session expired',
          expiredAt: session.expiresAt.toISOString()
        }
      });
      
      return res.status(401).json({ message: 'Session has expired' });
    }
    
    // Log successful session validation
    await AuditService.logSecurityEvent({
      userId: session.userId,
      action: 'session_validated',
      resource: 'user_session',
      ipAddress: req.ip || req.realIP,
      userAgent: req.headers['user-agent'],
      metadata: { 
        sessionId,
        validationTime: new Date().toISOString()
      }
    });
    
    res.json({ 
      valid: true, 
      session: {
        userId: session.userId,
        uuid: session.uuid,
        loginTime: session.loginTime,
        expiresAt: session.expiresAt,
        requiresPasswordChange: session.requiresPasswordChange
      }
    });
  } catch (error) {
    console.error('Session validation error:', error);
    res.status(500).json({ message: 'Session validation failed' });
  }
});

// Session refresh endpoint
router.post('/api/portal/refresh-session', validate(z.object({
  sessionId: z.string().min(1, 'Session ID is required')
})), async (req, res) => {
  try {
    const { sessionId } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ message: 'Session ID required' });
    }
    
    const sessionManager = new SecureSessionManager();
    const session = await sessionManager.getSession(sessionId);
    
    if (!session) {
      // Log invalid session refresh attempt
      await AuditService.logSecurityEvent({
        action: 'session_refresh_failed',
        resource: 'user_session',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          sessionId,
          reason: 'Session not found'
        }
      });
      
      return res.status(401).json({ message: 'Invalid or expired session' });
    }
    
    // Check if session has expired
    if (session.expiresAt && new Date(session.expiresAt) <= new Date()) {
      // Delete expired session
      await sessionManager.deleteSession(sessionId);
      
      // Log expired session refresh attempt
      await AuditService.logSecurityEvent({
        userId: session.userId,
        action: 'session_refresh_expired',
        resource: 'user_session',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          sessionId,
          reason: 'Session expired during refresh',
          expiredAt: session.expiresAt.toISOString()
        }
      });
      
      return res.status(401).json({ message: 'Session has expired' });
    }
    
    // Extend session by 8 hours from now
    const newExpiry = new Date(Date.now() + 8 * 60 * 60 * 1000);
    
    // Update session expiry in database
    await sessionManager.extendSession(sessionId, newExpiry);
    
    // Log successful session refresh
    await AuditService.logSecurityEvent({
      userId: session.userId,
      action: 'session_refreshed',
      resource: 'user_session',
      ipAddress: req.ip || req.realIP,
      userAgent: req.headers['user-agent'],
      metadata: { 
        sessionId,
        oldExpiry: session.expiresAt?.toISOString(),
        newExpiry: newExpiry.toISOString(),
        refreshTime: new Date().toISOString()
      }
    });
    
    res.json({ 
      message: 'Session refreshed successfully',
      expiresAt: newExpiry.toISOString()
    });
  } catch (error) {
    console.error('Session refresh error:', error);
    res.status(500).json({ message: 'Session refresh failed' });
  }
});

export default router;
