import { Router } from 'express';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { storage } from '../storage';
import { AuditService } from '../services/auditService';
// We'll import these directly in the route handlers as needed
// import { openaiService } from '../services/openai';
// import { twilioService } from '../services/twilio';

const router = Router();

// Temporary storage for registration sessions (in production, use Redis)
const registrationSessions = new Map<string, {
  userData: any;
  otpCode: string;
  otpExpiry: Date;
  verified: boolean;
}>();

const registrationSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(10)
});

const verifyOtpSchema = z.object({
  registrationId: z.string(),
  otpCode: z.string().min(6).max(6)
});

// Generate OTP code
function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Generate secure initial password
function generateSecurePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const length = 12;
  let password = '';
  const randomBytes = crypto.randomBytes(length);
  
  for (let i = 0; i < length; i++) {
    password += chars[randomBytes[i] % chars.length];
  }
  
  // Ensure password meets complexity requirements
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%]/.test(password);
  
  if (!hasUpper || !hasLower || !hasNumber || !hasSpecial) {
    return generateSecurePassword(); // Regenerate if doesn't meet requirements
  }
  
  return password;
}

// Check if user is allowed to register
async function checkAllowlist(email: string, phone: string): Promise<boolean> {
  try {
    const emails = await storage.getAllowlistEmails();
    const phones = await storage.getAllowlistPhones();
    
    // Check exact email match
    const emailMatch = emails.find(e => e?.email?.toLowerCase() === email.toLowerCase());
    if (emailMatch) return true;
    
    // Check domain match
    const emailDomain = email.split('@')[1];
    const domainMatch = emails.find(e => e.domain && emailDomain.toLowerCase() === e.domain.toLowerCase());
    if (domainMatch) return true;
    
    // Check exact phone match
    const phoneMatch = phones.find(p => p.phone === phone);
    if (phoneMatch) return true;
    
    // Check prefix match
    const prefixMatch = phones.find(p => p.prefix && phone.startsWith(p.prefix));
    if (prefixMatch) return true;
    
    return false;
  } catch (error) {
    console.error('Error checking allowlist:', error);
    return false; // Fail closed
  }
}

// Registration endpoint
router.post('/register', async (req, res) => {
  try {
    const userData = registrationSchema.parse(req.body);
    
    // Check if user is allowed to register
    const isAllowed = await checkAllowlist(userData.email, userData.phone);
    if (!isAllowed) {
      // Log blocked registration attempt
      await AuditService.logSecurityEvent({
        action: 'registration_blocked',
        resource: 'user_registration',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          email: userData.email,
          phone: userData.phone,
          reason: 'Not in allowlist'
        }
      });
      return res.status(403).json({
        message: 'Registration not permitted. Please contact the conference organizers if you believe this is an error.'
      });
    }
    
    // Check if user already exists
    const existingUser = await storage.getUserByEmail(userData.email);
    if (existingUser) {
      return res.status(400).json({
        message: 'An account with this email already exists.'
      });
    }
    
    // Generate OTP and registration session
    const otpCode = generateOtpCode();
    const registrationId = nanoid();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    
    // Store registration session
    registrationSessions.set(registrationId, {
      userData,
      otpCode,
      otpExpiry,
      verified: false
    });
    
    // Send OTP via WhatsApp
    console.log('📱 Attempting to send WhatsApp OTP to:', userData.phone);
    try {
      const { TwilioService } = await import('../services/twilioService');
      const message = `🎤 Conference AI Assistant

Your verification code is: *${otpCode}*

This code expires in 10 minutes.

Conference Registration Team`;
      
      console.log('📤 Sending WhatsApp message with content:', message);
      const sent = await TwilioService.sendWhatsAppMessage(userData.phone, message);
      
      if (sent) {
        console.log('✅ WhatsApp OTP sent successfully to:', userData.phone);
        await storage.logActivity('info', 'WhatsApp OTP sent successfully', {
          phone: userData.phone,
          registrationId
        });
      } else {
        console.log('❌ Failed to send WhatsApp OTP - Twilio returned false');
        await storage.logActivity('error', 'WhatsApp OTP send failed', {
          phone: userData.phone,
          registrationId,
          error: 'TwilioService.sendWhatsAppMessage returned false'
        });
      }
    } catch (twilioError) {
      console.error('❌ Exception while sending WhatsApp OTP:', twilioError);
      // Continue registration but log error
      await storage.logActivity('error', 'Failed to send WhatsApp OTP', {
        phone: userData.phone,
        registrationId,
        error: twilioError instanceof Error ? twilioError.message : 'Unknown error'
      });
    }
    
    // Log successful registration initiation
    await AuditService.logSecurityEvent({
      action: 'registration_initiated',
      resource: 'user_registration',
      ipAddress: req.ip || req.realIP,
      userAgent: req.headers['user-agent'],
      metadata: { 
        registrationId,
        email: userData.email,
        phone: userData.phone,
        otpExpiry: otpExpiry.toISOString()
      }
    });
    
    res.json({
      registrationId,
      message: 'Registration initiated. Please check your WhatsApp for the verification code.'
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: 'Invalid registration data',
        errors: error.errors
      });
    }
    
    res.status(500).json({
      message: 'Registration failed. Please try again.'
    });
  }
});

// OTP verification endpoint
router.post('/verify-otp', async (req, res) => {
  try {
    const { registrationId, otpCode } = verifyOtpSchema.parse(req.body);
    
    const session = registrationSessions.get(registrationId);
    if (!session) {
      // Log invalid OTP verification attempt
      await AuditService.logSecurityEvent({
        action: 'otp_verification_failed',
        resource: 'user_registration',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          registrationId,
          reason: 'Invalid registration session'
        }
      });
      
      return res.status(400).json({
        message: 'Invalid or expired registration session.'
      });
    }
    
    // Check if OTP is expired
    if (new Date() > session.otpExpiry) {
      registrationSessions.delete(registrationId);
      
      // Log expired OTP attempt
      await AuditService.logSecurityEvent({
        action: 'otp_verification_expired',
        resource: 'user_registration',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          registrationId,
          reason: 'OTP expired',
          otpExpiry: session.otpExpiry.toISOString()
        }
      });
      
      return res.status(400).json({
        message: 'OTP code has expired. Please restart registration.'
      });
    }
    
    // Verify OTP code
    if (session.otpCode !== otpCode) {
      // Log invalid OTP code attempt
      await AuditService.logSecurityEvent({
        action: 'otp_verification_failed',
        resource: 'user_registration',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          registrationId,
          reason: 'Invalid OTP code',
          providedOtp: otpCode
        }
      });
      
      return res.status(400).json({
        message: 'Invalid OTP code. Please try again.'
      });
    }
    
    // Create user account
    const password = generateSecurePassword();
    const user = await storage.createUser({
      name: session.userData.name,
      email: session.userData.email,
      phone: session.userData.phone,
      passwordHash: await bcrypt.hash(password, 10), // Hash password
      passwordSet: false, // Force password change on first login
      requirePassword: true,
      preferences: {
        notifications: true,
        voiceEnabled: true,
        language: 'en',
        voiceModel: 'openai' // Add default voice model
      }
    });
    
    // Log successful user creation
    await AuditService.logSecurityEvent({
      userId: user.id,
      action: 'user_created',
      resource: 'user_account',
      ipAddress: req.ip || req.realIP,
      userAgent: req.headers['user-agent'],
      metadata: { 
        registrationId,
        email: user.email,
        phone: user.phone,
        name: user.name,
        uuid: user.uuid,
        createdAt: user.createdAt?.toISOString()
      }
    });
    
    // Generate access URLs and numbers
    const baseUrl = process.env.REPLIT_DEV_DOMAIN ? 
      `https://${process.env.REPLIT_DEV_DOMAIN}` : 
      `http://localhost:${process.env.PORT || 5000}`;
    
    const webUrl = `${baseUrl}/u/${user.uuid}`;
    const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || '+14155238886';
    const voiceNumber = process.env.TWILIO_PHONE_NUMBER || '+15005550006';
    
    // Send welcome message with access details
    console.log('🎉 Sending welcome message to newly registered user:', user.email);
    try {
      const { TwilioService } = await import('../services/twilioService');
      const welcomeMessage = `🎉 Welcome to the Conference, ${user.name}!

Your registration is complete. Here are your access details:

🌐 *Web Portal:*
${webUrl}

🔒 *Initial Password:*
${password}

⚠️ *Important:* You'll be asked to change this password on first login.

*Security Tips:*
• Keep your portal URL private
• Don't share your password
• Change your password immediately after first login
• Use a strong, unique password

📱 *WhatsApp Chat:*
Just reply to this number to start chatting with the AI

📞 *Voice Calls:*
Call ${voiceNumber} to speak directly with the AI assistant

*How to use:*
• Ask questions about the conference agenda
• Get speaker information
• Find session details
• Request general assistance

Your AI assistant is available 24/7 throughout the conference. Have a great experience!

Conference Team`;
      
      console.log('📤 Sending welcome WhatsApp message...');
      const sent = await TwilioService.sendWhatsAppMessage(user.phone || '', welcomeMessage);
      
      if (sent) {
        console.log('✅ Welcome message sent successfully');
        await storage.logActivity('info', 'Welcome WhatsApp message sent', {
          userId: user.id,
          phone: user.phone
        });
      } else {
        console.log('❌ Failed to send welcome message');
        await storage.logActivity('error', 'Welcome WhatsApp message failed', {
          userId: user.id,
          phone: user.phone
        });
      }
    } catch (twilioError: any) {
      console.error('❌ Exception sending welcome message:', twilioError);
      await storage.logActivity('error', 'Failed to send welcome WhatsApp', {
        userId: user.id,
        error: twilioError.message
      });
    }

    // Send welcome email if email service is configured
    try {
      const { EmailService } = await import('../services/emailService');
      if (EmailService.isConfigured()) {
        console.log('📧 Sending welcome email...');
        const emailSent = await EmailService.sendWelcomeEmail(
          user.email || '', 
          user.name || '', 
          webUrl, 
          whatsappNumber, 
          voiceNumber,
          password
        );
        
        if (emailSent) {
          console.log('✅ Welcome email sent successfully');
          await storage.logActivity('info', 'Welcome email sent to new user', {
            userId: user.id,
            email: user.email
          });
        } else {
          console.log('❌ Failed to send welcome email');
          await storage.logActivity('warning', 'Welcome email failed', {
            userId: user.id,
            email: user.email
          });
        }
      } else {
        console.log('📧 Email service not configured, skipping welcome email');
      }
    } catch (emailError: any) {
      console.error('❌ Exception sending welcome email:', emailError);
      await storage.logActivity('error', 'Welcome email exception', {
        userId: user.id,
        error: emailError.message
      });
    }
    
    // Log successful registration
    await storage.logActivity('info', 'User registration completed', {
      userId: user.id,
      email: user.email,
      phone: user.phone
    });
    
    // Clean up registration session
    registrationSessions.delete(registrationId);
    
    res.json({
      message: 'Registration completed successfully',
      webUrl,
      whatsappNumber,
      voiceNumber,
      user: {
        id: user.id,
        uuid: user.uuid,
        name: user.name,
        email: user.email
      }
    });
    
  } catch (error) {
    console.error('OTP verification error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: 'Invalid verification data',
        errors: error.errors
      });
    }
    
    res.status(500).json({
      message: 'Verification failed. Please try again.'
    });
  }
});

// Resend OTP endpoint
router.post('/resend-otp', async (req, res) => {
  try {
    const { registrationId } = req.body;
    
    const session = registrationSessions.get(registrationId);
    if (!session) {
      // Log invalid resend OTP attempt
      await AuditService.logSecurityEvent({
        action: 'otp_resend_failed',
        resource: 'user_registration',
        ipAddress: req.ip || req.realIP,
        userAgent: req.headers['user-agent'],
        metadata: { 
          registrationId,
          reason: 'Invalid registration session'
        }
      });
      
      return res.status(400).json({
        message: 'Invalid registration session.'
      });
    }
    
    // Generate new OTP
    const newOtpCode = generateOtpCode();
    const newExpiry = new Date(Date.now() + 10 * 60 * 1000);
    
    // Update session
    session.otpCode = newOtpCode;
    session.otpExpiry = newExpiry;
    registrationSessions.set(registrationId, session);
    
    // Log OTP resend
    await AuditService.logSecurityEvent({
      action: 'otp_resent',
      resource: 'user_registration',
      ipAddress: req.ip || req.realIP,
      userAgent: req.headers['user-agent'],
      metadata: { 
        registrationId,
        newOtpExpiry: newExpiry.toISOString(),
        phone: session.userData.phone
      }
    });
    
    // Resend OTP
    const { TwilioService } = await import('../services/twilioService');
    const message = `🎤 Conference AI Assistant

Your new verification code is: *${newOtpCode}*

This code expires in 10 minutes.

Conference Registration Team`;
    
    await TwilioService.sendWhatsAppMessage(session.userData.phone || '', message);
    
    res.json({
      message: 'New OTP code sent to your WhatsApp.'
    });
    
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({
      message: 'Failed to resend OTP. Please try again.'
    });
  }
});

export default router;