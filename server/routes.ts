import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { ConferenceWebSocketService } from "./services/websocket";
import { voiceRouter } from "./routes/voice";
import { searchRouter } from "./routes/search";
import { z } from "zod";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { blockCrawlers, rateLimitCrawlers, validateUserAgent } from "./middleware/crawler-protection";
import { SecureSessionManager } from "./sessionStorage";
import { validate, userRegistrationSchema } from "./validation";
import { otpRateLimit, authRateLimit } from "./middleware/security";

const JWT_SECRET = process.env.JWT_SECRET || "conference-ai-secret";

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

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Initialize WebSocket service
  const wsService = new ConferenceWebSocketService(httpServer);

  // Apply crawler protection middleware globally
  app.use(validateUserAgent);
  app.use(rateLimitCrawlers);
  app.use(blockCrawlers);

  // Serve robots.txt to prevent search engine indexing
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(`User-agent: *
Disallow: /

# This is a private conference AI assistant system
# All pages are private and should not be indexed`);
  });

  // Authentication middleware (temporarily bypassed for development)
  const authenticateAdmin = async (req: any, res: any, next: any) => {
    // Bypass authentication in development mode
    if (process.env.NODE_ENV === 'development') {
      req.admin = { id: 'dev-admin', username: 'admin' };
      return next();
    }
    
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      req.admin = decoded;
      next();
    } catch (error) {
      return res.status(401).json({ message: 'Invalid token' });
    }
  };

  // User registration - use OTP flow from userRegistration module
  app.post('/api/register', otpRateLimit, validate(userRegistrationSchema), async (req, res) => {
    console.log('🔄 Registration request received:', { 
      email: req.body.email, 
      phone: req.body.phone, 
      name: req.body.name 
    });
    
    try {
      const { nanoid } = await import('nanoid');
      const userData = req.body;
      
      // Check if user is allowed to register (reuse allowlist logic)
      console.log('🔍 Checking allowlist for user:', { email: userData.email, phone: userData.phone });
      let allowed = false;
      if (userData.email) {
        console.log('📧 Checking email allowlist...');
        allowed = await storage.checkEmailAllowed(userData.email);
        console.log('📧 Email allowlist result:', allowed);
      }
      if (!allowed && userData.phone) {
        console.log('📱 Checking phone allowlist...');
        allowed = await storage.checkPhoneAllowed(userData.phone);
        console.log('📱 Phone allowlist result:', allowed);
      }
      
      if (!allowed) {
        console.log('❌ Registration denied for:', userData.email);
        await storage.logActivity('warn', 'Registration attempt denied', { 
          email: userData.email, 
          phone: userData.phone 
        });
        return res.status(403).json({ 
          message: 'Registration not permitted. Please contact the conference organizers if you believe this is an error.' 
        });
      }

      // Check if user already has a completed registration
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        console.log('📱 Sending WhatsApp reminder to existing user:', userData.email);
        
        // Generate the portal link for existing user
        const baseUrl = process.env.REPLIT_DEV_DOMAIN ? 
          `https://${process.env.REPLIT_DEV_DOMAIN}` : 
          `http://localhost:${process.env.PORT || 5000}`;
        const webUrl = `${baseUrl}/u/${existingUser.uuid}`;
        const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || '+14155238886';
        const voiceNumber = process.env.TWILIO_PHONE_NUMBER || '+15005550006';
        
        // Send WhatsApp reminder with access details
        try {
          const { TwilioService } = await import('./services/twilioService');
          const reminderMessage = `🎤 Conference AI Assistant

Hello ${existingUser.name}! You already have an account with us.

Here are your access details:

🌐 *Web Chat & Voice:*
${webUrl}

📱 *WhatsApp Chat:*
Just reply to this number to start chatting with the AI

📞 *Voice Calls:*
Call ${voiceNumber} to speak directly with the AI assistant

Your AI assistant is available 24/7 throughout the conference!

Conference Team`;
          
          console.log('📤 Sending WhatsApp reminder...');
          let sent = false;
          try {
            sent = await TwilioService.sendWhatsAppMessage(existingUser.phone || '', reminderMessage);
            
            if (sent) {
              console.log('✅ WhatsApp reminder sent successfully');
              await storage.logActivity('info', 'WhatsApp reminder sent to existing user', {
                userId: existingUser.id,
                phone: existingUser.phone
              });
            } else {
              console.log('❌ Failed to send WhatsApp reminder - likely 24-hour window restriction');
              await storage.logActivity('warning', 'WhatsApp reminder failed - 24h window restriction', {
                userId: existingUser.id,
                phone: existingUser.phone,
                solution: 'User should message the WhatsApp number first to restart 24h window'
              });
            }
          } catch (error: any) {
            console.error('❌ WhatsApp reminder error:', error);
            sent = false;
          }
        } catch (twilioError: any) {
          console.error('❌ Exception sending WhatsApp reminder:', twilioError);
          await storage.logActivity('error', 'WhatsApp reminder exception', {
            userId: existingUser.id,
            error: twilioError.message
          });
        }
        
        return res.status(200).json({
          message: 'You already have an account with us! We\'ve sent a reminder to your WhatsApp.',
          existingAccount: true,
          reminderSent: true,
          whatsappNumber: whatsappNumber,
          instructions: 'Check your WhatsApp for access details.'
        });
      }

      // Check if there's already a pending registration session for this email/phone
      const sessionManager = new SecureSessionManager();
      const existingSessions = await sessionManager.getAllRegistrationSessions();
      
      for (const session of existingSessions) {
        if ((session.userData.email === userData.email || session.userData.phone === userData.phone) && !session.verified) {
          console.log('⚠️ Registration attempt blocked - pending verification already exists for:', { 
            email: userData.email, 
            phone: userData.phone,
            existingSessionId: session.id,
            sessionCreated: session.createdAt
          });
          
          await storage.logActivity('warn', 'Duplicate registration attempt blocked', { 
            email: userData.email, 
            phone: userData.phone,
            reason: 'Pending OTP verification already exists',
            existingSessionId: session.id
          });
          
          return res.status(409).json({
            message: 'A registration is already in progress for this email/phone. Please check your messages for the verification code, or wait a few minutes before trying again.',
            error: 'registration_in_progress',
            instructions: 'Check your WhatsApp/Email for the verification code, or wait a few minutes before trying again.',
            cooldownMinutes: 10
          });
        }
      }
      
      // Clean up any existing incomplete registrations for this email
      for (const session of existingSessions) {
        if (session.userData.email === userData.email && !session.verified) {
          await sessionManager.deleteRegistrationSession(session.id);
        }
      }
      console.log('🧹 Cleaned up incomplete registration sessions for:', userData.email);

      // Generate OTP and registration session (use in-memory for now)
      const generateOtpCode = () => Math.floor(100000 + Math.random() * 900000).toString();
      const otpCode = generateOtpCode();
      const registrationId = nanoid();
      const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      
      console.log('🔑 Generated OTP for testing:', { registrationId, otpCode });

      // Store in encrypted database session storage
      await sessionManager.createRegistrationSession(registrationId, {
        userData,
        otpCode,
        otpExpiry,
        verified: false,
        createdAt: new Date()
      });

      console.log('📱 Attempting to send WhatsApp OTP to:', userData.phone);
      
      // Send OTP via both WhatsApp and Email
      const { TwilioService } = await import('./services/twilioService');
      const { EmailService } = await import('./services/emailService');
      
      console.log('📤 Sending OTP via WhatsApp and Email...');
      
      // Send WhatsApp OTP
      const whatsappPromise = TwilioService.sendWhatsAppOTP(userData.phone, otpCode);
      
      // Send Email OTP (only if email service is configured)
      const emailPromise = EmailService.isConfigured() 
        ? EmailService.sendOTPEmail(userData.email, otpCode, registrationId)
        : Promise.resolve(false);
      
      let whatsappSent = false;
      let emailSent = false;
      
      try {
        const [whatsappResult, emailResult] = await Promise.all([whatsappPromise, emailPromise]);
        whatsappSent = whatsappResult;
        emailSent = emailResult;
        
        console.log('📊 OTP delivery results:', { whatsappSent, emailSent });
        
        if (whatsappSent || emailSent) {
          const channels = [];
          if (whatsappSent) channels.push('WhatsApp/SMS');
          if (emailSent) channels.push('Email');
          
          console.log(`✅ OTP sent successfully via: ${channels.join(' and ')}`);
          await storage.logActivity('info', `OTP sent successfully via ${channels.join(' and ')}`, {
            phone: userData.phone,
            email: userData.email,
            registrationId,
            whatsappSent,
            emailSent
          });
        } else {
          console.log('❌ Failed to send OTP via all channels (WhatsApp and Email)');
          await storage.logActivity('error', 'OTP delivery failed on all channels', {
            phone: userData.phone,
            email: userData.email,
            registrationId,
            error: 'Both WhatsApp/SMS and Email delivery failed'
          });
          
          // Return early with helpful message about manual contact
          return res.status(400).json({
            message: 'Unable to send verification code via WhatsApp or Email. Please contact our support team for manual verification.',
            error: 'otp_delivery_failed',
            supportContact: 'Please contact conference support for manual registration assistance.',
            alternativeInstructions: 'You can also try sending a message to our WhatsApp number first, then try registering again.'
          });
        }
      } catch (deliveryError: any) {
        console.error('❌ Exception during OTP delivery:', deliveryError);
        await storage.logActivity('error', 'OTP delivery exception', {
          phone: userData.phone,
          registrationId,
          error: deliveryError.message,
          errorCode: deliveryError.code
        });
        
        // Handle 24-hour window restriction explicitly
        if (deliveryError.code === 63016) {
          return res.status(400).json({
            message: 'WhatsApp 24-hour messaging window has expired. Please send any message to our WhatsApp number first, then try registering again.',
            error: 'outside_messaging_window',
            whatsappNumber: process.env.TWILIO_WHATSAPP_NUMBER || '+14155238886',
            instructions: 'Send any message (like "Hi") to our WhatsApp number to restart the 24-hour messaging window, then try registration again.'
          });
        }
        
        // Return general error if other delivery errors
        return res.status(500).json({
          message: 'Failed to send verification code. Please try again.',
          error: 'delivery_failed'
        });
      }

      // Determine which channels were used for user instructions  
      const deliveryChannels = [];
      if (whatsappSent) deliveryChannels.push('WhatsApp/SMS');
      if (emailSent) deliveryChannels.push('Email');
      
      // Fallback message if no channels worked
      if (deliveryChannels.length === 0) {
        deliveryChannels.push('support contact');
      }
      
      res.json({
        registrationId,
        message: `Registration initiated. Please check your ${deliveryChannels.join(' and ')} for the verification code.`,
        debug: undefined,
        instructions: `Check ${deliveryChannels.join(' and ')} for your verification code. The code expires in 10 minutes.`,
        deliveryChannels: {
          whatsapp: whatsappSent,
          email: emailSent
        }
      });
      
    } catch (error: any) {
      console.error('❌ Registration error:', error);
      await storage.logActivity('error', 'Registration failed', { 
        email: req.body.email, 
        phone: req.body.phone, 
        error: error.message 
      });
      res.status(500).json({ message: 'Registration failed' });
    }
  });

  // Get user by UUID for portal access
  app.get('/api/users/:uuid', async (req, res) => {
    try {
      const user = await storage.getUserByUuid(req.params.uuid);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      res.json({
        id: user.id,
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        phone: user.phone,
        isTestUser: user.isTestUser || false,
        emailVerified: user.emailVerified || false,
        phoneVerified: user.phoneVerified || false,
        preferences: user.preferences,
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch user' });
    }
  });

  // Send verification code for email or phone
  app.post('/api/users/:uuid/send-verification', otpRateLimit, validate(z.object({
    type: z.enum(['email', 'phone']),
    contact: z.string().min(1)
  })), async (req, res) => {
    try {
      const { type, contact } = req.body;
      const user = await storage.getUserByUuid(req.params.uuid);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Generate verification code
      const { nanoid } = await import('nanoid');
      const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
      const verificationId = nanoid();
      
      // Store verification session in encrypted database
      const sessionManager = new SecureSessionManager();
      await sessionManager.createSession(verificationId, {
        userId: user.id,
        type,
        contact,
        code: verificationCode,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
      });

      // Send verification code
      if (type === 'email') {
        const { EmailService } = await import('./services/emailService');
        const subject = 'Email Verification Code';
        const message = `Your email verification code is: ${verificationCode}\n\nThis code expires in 10 minutes.`;
        
        const sent = await EmailService.sendEmail(contact, subject, message);
        if (sent) {
          await storage.logActivity('info', 'Email verification code sent', {
            userId: user.id,
            email: contact
          });
          res.json({ message: 'Verification code sent to email', verificationId });
        } else {
          res.status(500).json({ message: 'Failed to send email verification code' });
        }
      } else if (type === 'phone') {
        const { TwilioService } = await import('./services/twilioService');
        const message = `Your WhatsApp verification code is: ${verificationCode}\n\nThis code expires in 10 minutes.`;
        
        const sent = await TwilioService.sendWhatsAppMessage(contact, message);
        if (sent) {
          await storage.logActivity('info', 'Phone verification code sent', {
            userId: user.id,
            phone: contact
          });
          res.json({ message: 'Verification code sent to WhatsApp', verificationId });
        } else {
          res.status(500).json({ message: 'Failed to send WhatsApp verification code' });
        }
      } else {
        res.status(400).json({ message: 'Invalid verification type' });
      }
    } catch (error: any) {
      console.error('Error sending verification code:', error);
      res.status(500).json({ message: 'Failed to send verification code' });
    }
  });

  // Verify contact (email or phone)
  app.post('/api/users/:uuid/verify-contact', otpRateLimit, validate(z.object({
    type: z.enum(['email', 'phone']),
    code: z.string().min(1)
  })), async (req, res) => {
    try {
      const { type, code } = req.body;
      const user = await storage.getUserByUuid(req.params.uuid);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Find verification session from encrypted database
      const sessionManager = new SecureSessionManager();
      const foundSession = await sessionManager.getSession(code);
      
      if (!foundSession || foundSession.userId !== user.id || foundSession.type !== type) {
        return res.status(400).json({ message: 'Invalid verification code' });
      }
      
      if (new Date() > foundSession.expiresAt) {
        await sessionManager.deleteSession(code);
        return res.status(400).json({ message: 'Invalid verification code' });
      }

      // Update user verification status and contact info if changed
      const updates: any = {};
      if (type === 'email') {
        updates.emailVerified = true;
        if (foundSession.contact !== user.email) {
          updates.email = foundSession.contact;
        }
      } else if (type === 'phone') {
        updates.phoneVerified = true;
        if (foundSession.contact !== user.phone) {
          updates.phone = foundSession.contact;
        }
      }

      // Update user in database
      await storage.updateUser(user.id, updates);
      
      // Clean up verification session
      await sessionManager.deleteSession(code);
      
      await storage.logActivity('info', `${type} verification completed`, {
        userId: user.id,
        [type]: foundSession.contact
      });

      res.json({ 
        message: `${type === 'email' ? 'Email' : 'Phone number'} verified successfully`,
        verified: true 
      });
    } catch (error: any) {
      console.error('Error verifying contact:', error);
      res.status(500).json({ message: 'Failed to verify contact' });
    }
  });

  // Get agenda days
  app.get('/api/agenda/days', async (req, res) => {
    try {
      const days = await storage.getAgendaDays();
      res.json(days);
    } catch (error: any) {
      console.error('Error fetching agenda days:', error);
      res.status(500).json({ message: 'Failed to fetch agenda days' });
    }
  });

  // Get agenda sessions
  app.get('/api/agenda/sessions', async (req, res) => {
    try {
      const { dayId } = req.query;
      const sessions = await storage.getAgendaSessions(dayId as string);
      res.json(sessions);
    } catch (error: any) {
      console.error('Error fetching agenda sessions:', error);
      res.status(500).json({ message: 'Failed to fetch agenda sessions' });
    }
  });

  // Get current sessions
  app.get('/api/agenda/current', async (req, res) => {
    try {
      const sessions = await storage.getCurrentSessions();
      res.json(sessions);
    } catch (error: any) {
      console.error('Error fetching current sessions:', error);
      res.status(500).json({ message: 'Failed to fetch current sessions' });
    }
  });

  // Get user's conversation history
  app.get('/api/users/:uuid/conversations', async (req, res) => {
    try {
      const user = await storage.getUserByUuid(req.params.uuid);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const conversations = await storage.getConversationsByUser(user.uuid); // Fix: use user.uuid instead of user.id
      
      // Get messages for each conversation
      const conversationsWithMessages = await Promise.all(
        conversations.map(async (conv) => {
          const messages = await storage.getMessagesByConversation(conv.id);
          return {
            ...conv,
            messages: messages.map(msg => ({
              id: msg.id,
              direction: msg.direction,
              content: msg.content,
              timestamp: msg.timestamp,
              channel: msg.channel
            }))
          };
        })
      );

      res.json(conversationsWithMessages);
    } catch (error) {
      console.error('Error fetching user conversations:', error);
      res.status(500).json({ message: 'Failed to fetch conversations' });
    }
  });

  // Get messages for a specific channel
  app.get('/api/users/:uuid/messages', async (req, res) => {
    try {

      // Disable caching for real-time message updates
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      const user = await storage.getUserByUuid(req.params.uuid);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const channel = req.query.channel as string;
      
      // Get user's conversations - if no channel specified, get all conversations
     // Get user's conversations - if no channel specified, get all conversations  
      // Note: Some conversations use UUID as userId, others use internal ID
      const conversationsByUuid = await storage.getConversationsByUser(req.params.uuid);
      const conversationsById = await storage.getConversationsByUser(user.id);
      const conversations = [...conversationsByUuid, ...conversationsById]; 
      
      let targetConversations = conversations;
      if (channel) {
        // Filter to specific channel if requested
        targetConversations = conversations.filter(conv => conv.channel === channel);
      } else {
        // If no channel specified, include web_text and web_voice for unified chat history
        targetConversations = conversations.filter(conv => 
          conv.channel === 'web_text' || conv.channel === 'web_voice'
        );
      }
      
      if (targetConversations.length === 0) {
        return res.json([]); // No conversation history yet
      }
      
      // Get messages from all target conversations
      let allMessages: any[] = [];
      for (const conversation of targetConversations) {
        const messages = await storage.getMessagesByConversation(conversation.id);
        allMessages.push(...messages);
      }
      
      // Sort all messages by timestamp for chronological order
      allMessages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      
      // Transform to match chat interface format
      const formattedMessages = allMessages.map(msg => ({
        id: msg.id,
        content: msg.content,
        direction: msg.direction,
        timestamp: msg.timestamp,
        channel: msg.channel,
        metadata: msg.metadata,
      }));
      
      res.json(formattedMessages);
    } catch (error: any) {
      console.error('Error fetching messages:', error);
      res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  // Agenda endpoints
  app.get('/api/agenda/days', async (req, res) => {
    try {
      const days = await storage.getAgendaDays();
      res.json(days);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch agenda days' });
    }
  });

  app.get('/api/agenda/sessions', async (req, res) => {
    try {
      const { dayId } = req.query;
      const sessions = await storage.getAgendaSessions(dayId as string);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch sessions' });
    }
  });

  app.get('/api/agenda/current', async (req, res) => {
    try {
      const sessions = await storage.getCurrentSessions();
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch current sessions' });
    }
  });

  // Admin authentication
  app.post('/api/admin/login', authRateLimit, validate(z.object({
    username: z.string().min(1, 'Username is required'),
    password: z.string().min(1, 'Password is required')
  })), async (req, res) => {
    try {
      const { username, password } = req.body;
      
      console.log('🔐 Admin login attempt:', { username, passwordLength: password?.length });
      
      const admin = await storage.getAdminByUsername(username);
      console.log('👤 Admin lookup result:', admin ? 'Found' : 'Not found');
      
      if (!admin) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const isValidPassword = await bcrypt.compare(password, admin.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const token = jwt.sign(
        { id: admin.id, username: admin.username, role: admin.role },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({ token, admin: { id: admin.id, username: admin.username, role: admin.role } });
    } catch (error) {
      res.status(500).json({ message: 'Login failed' });
    }
  });

  // Admin dashboard data
  app.get('/api/admin/dashboard', authenticateAdmin, async (req, res) => {
    try {
      const [metrics, recentConversations, channelStatus, tokenUsage] = await Promise.all([
        storage.getDashboardMetrics(),
        storage.getRecentConversations(10),
        storage.getChannelStatus(),
        storage.getTokenUsageStats(),
      ]);

      res.json({
        metrics,
        recentConversations,
        channelStatus,
        tokenUsage,
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch dashboard data' });
    }
  });

  // Admin - Get all conversations
  app.get('/api/admin/conversations', authenticateAdmin, async (req, res) => {
    try {
      const conversations = await storage.getRecentConversations(100);
      res.json(conversations);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch conversations' });
    }
  });

  // Admin - Allow list management
  app.get('/api/admin/allowlist/emails', authenticateAdmin, async (req, res) => {
    try {
      const emails = await storage.getAllowlistEmails();
      res.json(emails);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch email allowlist' });
    }
  });

  app.post('/api/admin/allowlist/emails', authenticateAdmin, validate(z.object({
    email: z.string().email().optional(),
    domain: z.string().min(1, 'Either email or domain is required')
  }).refine(data => data.email || data.domain, {
    message: 'Either email or domain must be provided'
  })), async (req, res) => {
    try {
      const { email, domain } = req.body;
      const result = await storage.addAllowlistEmail(email, domain);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to add email to allowlist' });
    }
  });

  app.get('/api/admin/allowlist/phones', authenticateAdmin, async (req, res) => {
    try {
      const phones = await storage.getAllowlistPhones();
      res.json(phones);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch phone allowlist' });
    }
  });

  app.post('/api/admin/allowlist/phones', authenticateAdmin, validate(z.object({
    phone: z.string().min(1, 'Phone number is required'),
    prefix: z.string().optional()
  })), async (req, res) => {
    try {
      const { phone, prefix } = req.body;
      const result = await storage.addAllowlistPhone(phone, prefix);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to add phone to allowlist' });
    }
  });

  // Chat endpoints
  app.post('/api/chat', validate(z.object({
    userId: z.string().min(1, 'User ID is required'),
    message: z.string().optional(),
    content: z.string().optional(),
    channel: z.enum(['web_text', 'web_voice', 'whatsapp_text', 'whatsapp_voice', 'twilio_voice']).default('web_text'),
    debug: z.boolean().optional()
  })), async (req, res) => {
    try {
      const { userId, message, content, channel = 'web_text', debug = false } = req.body;
      const messageContent = message || content;
      
      // Handle non-UUID userIds for testing (like phone numbers or test strings)
      let actualUserId = userId;
      let user = null;
      
      // Check if userId is a valid UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(userId)) {
        // For testing/demo purposes, try to find user by phone or create a test conversation without userId
        if (userId.startsWith('+') || userId.startsWith('test-')) {
          console.log('📱 Using non-UUID identifier for testing:', userId);
          // Skip user lookup for testing scenarios
          actualUserId = null;
        } else {
          return res.status(400).json({
            success: false,
            response: "Invalid user ID format"
          });
        }
      } else {
        // Look up user by UUID (not by ID)
        user = await storage.getUserByUuid(actualUserId);
      }
      
      // Find or create conversation (skip conversation lookup for non-UUID test cases)
      let conversations: any[] = [];
      let conversation = null;
      
      if (actualUserId) {
            // Check for conversations using both UUID and internal ID for compatibility
        const conversationsByUuid = await storage.getConversationsByUser(actualUserId);
        const user = await storage.getUserByUuid(actualUserId);
        const conversationsById = user ? await storage.getConversationsByUser(user.id) : [];
        conversations = [...conversationsByUuid, ...conversationsById];
        conversation = conversations.find(c => c.channel === channel && c.status === 'active');
      }
      
      if (!conversation) {
        // For test cases without valid UUID, create minimal conversation data
        if (!actualUserId) {
          conversation = {
            id: `test-conv-${Date.now()}`,
            userId: userId, // Keep original for reference
            channel,
            status: 'active',
            startedAt: new Date(),
          };
        } else {
          conversation = await storage.createConversation({
            userId: actualUserId,
            channel,
            status: 'active',
          });
        }
      }

      // Store user message (only if content exists and we have a real conversation ID)
      if (messageContent && messageContent.trim()) {
        if (actualUserId && conversation.id && !conversation.id.startsWith('test-conv-')) {
          await storage.createMessage({
            conversationId: conversation.id,
            direction: 'inbound',
            content: messageContent,
            channel,
          });
        }
        // For test cases, we skip message storage but continue with AI response
      } else {
        return res.status(400).json({
          success: false,
          response: "Message content is required"
        });
      }

      // Generate AI response using conferenceAI service
      const { conferenceAI } = await import('./services/openai');
      
      // Get user info and conversation history (user may be null for testing)
      if (!user && actualUserId) {
        user = await storage.getUserByUuid(actualUserId);
      }
      
      // Debug: Log user and debug status for debugging
      if (debug) {
        console.log('Debug mode requested:', debug);
        console.log('User found:', !!user);
        console.log('User isTestUser:', user?.isTestUser);
        console.log('Will enable debug:', debug && user?.isTestUser);
      }
      
      let messages: any[] = [];
      if (actualUserId && conversation.id && !conversation.id.startsWith('test-conv-')) {
        messages = await storage.getMessagesByConversation(conversation.id);
      }
      const currentSessions = await storage.getCurrentSessions();
      
      const aiResponse = await conferenceAI.generateResponse({
        userId,
        channel,
        conversationHistory: messages.map(msg => ({
          role: msg.direction === 'inbound' ? 'user' : 'assistant',
          content: msg.content,
          channel: msg.channel,
        })),
        agendaContext: `Current Session: ${currentSessions[0]?.title || 'None'}, Upcoming: ${currentSessions[1]?.title || 'None'}`,
      }, debug && user?.isTestUser);
      
      // Store AI response (only for real conversations)
      if (actualUserId && conversation.id && !conversation.id.startsWith('test-conv-')) {
        try {
          await storage.createMessage({
            conversationId: conversation.id,
            direction: 'outbound',
            content: aiResponse.response,
            channel,
            tokenUsage: aiResponse.tokensUsed,
          });
          console.log('✅ AI response saved to database successfully');
        } catch (error) {
          console.error('❌ Failed to save AI response to database:', error);
        }
      }

      // Handle tool calls from AI (modern approach)
      let communicationResults: any[] = [];
      if (aiResponse.toolCalls && aiResponse.toolCalls.length > 0 && user) {
        const { CommunicationService } = await import('./services/communicationService');
        
        for (const toolCall of aiResponse.toolCalls) {
          if (toolCall.type === 'function') {
            console.log('Processing tool call:', {
              name: toolCall.function.name,
              arguments: toolCall.function.arguments
            });
            
            if (toolCall.function.name === 'send_email' && user.email) {
              const { subject, content } = toolCall.function.arguments;
              const result = await CommunicationService.sendMessage({
                content,
                method: 'email',
                to: user.email,
                subject,
                userId: user.id
              });
              communicationResults.push({ type: 'email', result });
            } else if (toolCall.function.name === 'send_whatsapp' && user.phone) {
              const { content } = toolCall.function.arguments;
              const result = await CommunicationService.sendMessage({
                content,
                method: 'whatsapp',
                to: user.phone,
                userId: user.id
              });
              communicationResults.push({ type: 'whatsapp', result });
            } else if (toolCall.function.name === 'escalate_to_admin') {
              const { category, priority, summary, context } = toolCall.function.arguments;
              const { AdminSupportService } = await import('./services/adminSupportService');
              const result = await AdminSupportService.createSupportTicket({
                userId: user.id,
                conversationId: conversation.id,
                userMessage: messageContent,
                category: category || 'general',
                priority: priority || 'normal',
                aiContext: `${summary}\n\nContext: ${context || 'AI escalated this request'}`,
                channel
              });
              
              // Add escalation message to conversation
              if (result.success) {
                const { ChatFeedbackService } = await import('./services/chatFeedbackService');
                await ChatFeedbackService.addEscalationMessage(
                  conversation.id,
                  messageContent,
                  result.ticketId!
                );
              }
              
              communicationResults.push({ type: 'admin_escalation', result });
            }
          }
        }
      }

      // Build response message with tool call confirmations
      let responseMessage = aiResponse.response;
      if (communicationResults.length > 0) {
        for (const result of communicationResults) {
          if (result.type === 'email' && result.result.success) {
            responseMessage += `\n\n✅ Email sent successfully to your registered email address.`;
          } else if (result.type === 'whatsapp' && result.result.success) {
            responseMessage += `\n\n✅ WhatsApp message sent successfully to your registered phone number.`;
          } else if (result.type === 'admin_escalation' && result.result.success) {
            responseMessage += `\n\n🎫 I've forwarded your request to our admin team for personal assistance. You'll receive a response via email and WhatsApp within a few hours.`;
          } else if (result.result.error) {
            responseMessage += `\n\n❌ Failed to ${result.type === 'admin_escalation' ? 'escalate to admin' : `send ${result.type}`}: ${result.result.error}`;
          }
        }
      }

      const result: any = { 
        success: true, 
        conversationId: conversation.id, 
        response: responseMessage,
        tokensUsed: aiResponse.tokensUsed
      };

      if (communicationResults.length > 0) {
        result.communicationsSent = communicationResults;
      }

      if (debug && aiResponse.debug && user?.isTestUser) {
        result.debug = aiResponse.debug;
      }

      res.json(result);
    } catch (error) {
      console.error('Chat API error details:', {
        message: (error as any).message,
        stack: (error as any).stack,
        error: error
      });
      res.status(500).json({ 
        success: false, 
        response: "I'm experiencing technical difficulties. Please try again or contact conference staff for assistance."
      });
    }
  });

  // Realtime voice API routes
  app.use('/api/realtime', (await import('./routes/realtime')).default);

   // Voice model selection and ElevenLabs integration
   app.use('/api/voice', voiceRouter);
  
   // Semantic search and embeddings
   app.use('/api/search', searchRouter);

     // ElevenLabs webhook endpoints
  const { default: elevenLabsWebhooks } = await import('./routes/elevenlabs-webhooks');
  app.use('/api/elevenlabs', elevenLabsWebhooks);

  // HMAC signature validation for ElevenLabs webhooks
  const validateElevenLabsWebhook = async (req: any): Promise<boolean> => {
    const signature = req.headers['elevenlabs-signature'];
    if (!signature || !process.env.ELEVENLABS_WEBHOOK_SECRET) {
      console.error('Missing ElevenLabs signature or webhook secret');
      return false;
    }

    try {
      const { createHmac } = await import('crypto');
      const [timestampPart, hashPart] = signature.split(',');
      const timestamp = timestampPart.split('=')[1];
      const providedHash = hashPart.split('=')[1];

      // Validate timestamp (within 5 minutes)
      const now = Math.floor(Date.now() / 1000);
      if (Math.abs(now - parseInt(timestamp)) > 300) {
        console.error('ElevenLabs webhook timestamp too old');
        return false;
      }

      // Verify HMAC signature
      const payload = `${timestamp}.${JSON.stringify(req.body)}`;
      const hmac = createHmac('sha256', process.env.ELEVENLABS_WEBHOOK_SECRET);
      hmac.update(payload);
      const expectedHash = hmac.digest('hex');

      if (providedHash !== expectedHash) {
        console.error('ElevenLabs webhook signature mismatch');
        return false;
      }

      return true;
    } catch (error) {
      console.error('ElevenLabs webhook validation error:', error);
      return false;
    }
  };
  // ElevenLabs post-call webhook for automatic conversation sync
  app.post('/api/elevenlabs/post-call-webhook', async (req, res) => {
    try {
         // Validate webhook signature in production
         if (process.env.NODE_ENV === 'production' && !(await validateElevenLabsWebhook(req))) {
          return res.status(401).json({ error: 'Webhook signature validation failed' });
        }
      const { type, data, event_timestamp } = req.body;
      
      // Log incoming webhook for debugging
      console.log('📞 ElevenLabs post-call webhook received:', { type, conversation_id: data?.conversation_id });
      
      if (type === 'post_call_transcription') {
        // Extract user ID from dynamic variables (rain_user_id)
        const rainUserId = data.conversation_initiation_client_data?.dynamic_variables?.rain_user_id;
        
        if (!rainUserId) {
          console.error('Post-call webhook: No rain_user_id found in dynamic variables');
          return res.status(400).json({ 
            error: 'User ID not found in webhook data. Ensure rain_user_id is passed in ElevenLabs session creation.' 
          });
        }

        // Validate user exists in database
        const user = await storage.getUserByUuid(rainUserId);
        if (!user) {
          console.error(`Post-call webhook: User not found for ID ${rainUserId}`);
          return res.status(404).json({ error: 'User not found' });
        }

        // Get or create conversation record
        let conversation = await storage.getConversationByElevenLabsId(data.conversation_id);
        if (!conversation) {
          conversation = await storage.createConversation({
            userId: rainUserId,
            channel: 'web_voice',
            status: 'active',
            elevenLabsConversationId: data.conversation_id
          });
        }

        // Sync messages from ElevenLabs transcript
        let messagesSynced = 0;
        const transcript = data.transcript || [];
        
        for (const turn of transcript) {
          // Create unique message ID from conversation and timing
          const messageId = turn.id || `${data.conversation_id}_${turn.time_in_call_secs}_${turn.role}`;
          const existingMessage = await storage.getMessageByElevenLabsId(messageId);
          
          if (!existingMessage && turn.message?.trim()) {
            await storage.createMessage({
              conversationId: conversation.id,
              direction: turn.role === 'user' ? 'inbound' : 'outbound',
              content: turn.message,
              channel: 'web_voice',
              elevenLabsMessageId: messageId,
              metadata: {
                audioUrl: turn.audio_url,
                transcriptConfidence: turn.transcript_confidence,
                summaryApplied: turn.summary_applied
              }
            });
            messagesSynced++;
          }
        }

        // Mark conversation as completed
        await storage.updateConversation(conversation.id, {
          status: 'completed',
          endedAt: new Date(event_timestamp * 1000)
        });

        console.log(`✅ ElevenLabs post-call sync complete: ${messagesSynced} messages synced for user ${user.name} (${rainUserId})`);
        
        return res.json({
          success: true,
          message: `Conversation synced successfully. ${messagesSynced} messages imported.`,
          conversationId: conversation.id,
          messagesSynced,
          userId: rainUserId,
          timestamp: new Date().toISOString()
        });
        
      } else if (type === 'post_call_audio') {
        // Handle audio webhook (minimal processing for now)
        console.log(`🎵 ElevenLabs post-call audio webhook: ${data?.conversation_id}`);
        return res.json({ 
          success: true, 
          message: 'Audio webhook processed',
          conversationId: data?.conversation_id
        });
        
      } else {
        // Unknown webhook type
        console.warn(`❓ Unknown ElevenLabs webhook type: ${type}`);
        return res.json({ 
          success: true, 
          message: `Webhook type ${type} received but not processed` 
        });
      }
      
    } catch (error: any) {
      console.error('❌ ElevenLabs post-call webhook error:', error);
      return res.status(500).json({ 
        error: 'Internal server error processing post-call webhook',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  });

  // ElevenLabs webhook endpoint matching your configured URL pattern
  app.post('/api/voice/elevenlabs/events/:userId', async (req, res) => {
    try {
      // Validate webhook signature in production
      if (process.env.NODE_ENV === 'production' && !(await validateElevenLabsWebhook(req))) {
        return res.status(401).json({ error: 'Webhook signature validation failed' });
      }

      const { userId } = req.params;
      const { type, data, event_timestamp } = req.body;
      
      console.log(`📞 ElevenLabs webhook for user ${userId}:`, { type, conversation_id: data?.conversation_id });
      
      // Special handling for legacy webhook format (if needed)
      if (!type && req.body.event) {
        // Handle legacy format from your configured webhook
        console.log(`🎙️ ElevenLabs legacy event:`, req.body.event, `for user ${userId}`);
        return res.json({ success: true, message: 'Legacy event processed' });
      }
      
      if (type === 'post_call_transcription') {
        // Validate user exists
        const user = await storage.getUser(userId);
        if (!user) {
          console.error(`ElevenLabs webhook: User not found for ID ${userId}`);
          return res.status(404).json({ error: 'User not found' });
        }

        // Process the same way as the main post-call webhook
        let conversation = await storage.getConversationByElevenLabsId(data.conversation_id);
        if (!conversation) {
          conversation = await storage.createConversation({
            userId: userId,
            channel: 'web_voice',
            status: 'active',
            elevenLabsConversationId: data.conversation_id
          });
        }

        // Sync messages from transcript
        let messagesSynced = 0;
        const transcript = data.transcript || [];
        
        for (const turn of transcript) {
          const messageId = turn.id || `${data.conversation_id}_${turn.time_in_call_secs}_${turn.role}`;
          const existingMessage = await storage.getMessageByElevenLabsId(messageId);
          
          if (!existingMessage && turn.message?.trim()) {
            await storage.createMessage({
              conversationId: conversation.id,
              direction: turn.role === 'user' ? 'inbound' : 'outbound',
              content: turn.message,
              channel: 'web_voice',
              elevenLabsMessageId: messageId
            });
            messagesSynced++;
          }
        }

        // Mark conversation as completed
        await storage.updateConversation(conversation.id, {
          status: 'completed',
          endedAt: new Date(event_timestamp * 1000)
        });

        console.log(`✅ ElevenLabs webhook sync for ${user.name}: ${messagesSynced} messages synced`);
        
        return res.json({
          success: true,
          message: `Conversation synced successfully. ${messagesSynced} messages imported.`,
          conversationId: conversation.id,
          messagesSynced,
          userId,
          timestamp: new Date().toISOString()
        });
        
      } else {
        // Handle other webhook types
        console.log(`📞 ElevenLabs webhook type ${type} for user ${userId}`);
        return res.json({ 
          success: true, 
          message: `Webhook ${type} processed for user ${userId}` 
        });
      }
      
    } catch (error: any) {
      console.error(`❌ ElevenLabs webhook error for user ${req.params.userId}:`, error);
      return res.status(500).json({ 
        error: 'Internal server error processing webhook',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  });

  // Dashboard metrics endpoint
  app.get('/api/admin/metrics', authenticateAdmin, async (req, res) => {
    try {
      const metrics = await storage.getDashboardMetrics();
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching metrics:', error);
      res.status(500).json({ message: 'Failed to fetch metrics' });
    }
  });

  // Channel status endpoint
  app.get('/api/admin/channel-status', authenticateAdmin, async (req, res) => {
    try {
      const channelStatus = await storage.getChannelStatus();
      res.json(channelStatus);
    } catch (error) {
      console.error('Error fetching channel status:', error);
      res.status(500).json({ message: 'Failed to fetch channel status' });
    }
  });

  // Token usage endpoint
  app.get('/api/admin/token-usage', authenticateAdmin, async (req, res) => {
    try {
      const tokenUsage = await storage.getTokenUsageStats();
      res.json(tokenUsage);
    } catch (error) {
      console.error('Error fetching token usage:', error);
      res.status(500).json({ message: 'Failed to fetch token usage' });
    }
  });

  // Support tickets endpoints
  app.get('/api/admin/support-tickets', authenticateAdmin, async (req, res) => {
    try {
      const { AdminSupportService } = await import('./services/adminSupportService');
      const tickets = await AdminSupportService.getAllTickets();
      res.json(tickets);
    } catch (error) {
      console.error('Error fetching support tickets:', error);
      res.status(500).json({ message: 'Failed to fetch support tickets' });
    }
  });

  app.post('/api/admin/support-tickets/:ticketId/respond', authenticateAdmin, async (req, res) => {
    try {
      const { ticketId } = req.params;
      const { responseText, isInternal } = req.body;
      
      const { AdminSupportService } = await import('./services/adminSupportService');
      const result = await AdminSupportService.respondToTicket(ticketId, responseText, isInternal);
      
      if (result.success) {
        res.json({ success: true, responseId: result.responseId });
      } else {
        res.status(400).json({ success: false, error: result.error });
      }
    } catch (error) {
      console.error('Error responding to ticket:', error);
      res.status(500).json({ success: false, error: 'Failed to respond to ticket' });
    }
  });

  // Recent conversations endpoint
  app.get('/api/admin/conversations', authenticateAdmin, async (req, res) => {
    try {
      const conversations = await storage.getRecentConversations(20);
      res.json(conversations);
    } catch (error) {
      console.error('Error fetching conversations:', error);
      res.status(500).json({ message: 'Failed to fetch conversations' });
    }
  });

  // Activity feed endpoint
  app.get('/api/admin/activity', authenticateAdmin, async (req, res) => {
    try {
      const activities = await storage.getRecentActivityFeed(20);
      res.json(activities);
    } catch (error) {
      console.error('Error fetching activity:', error);
      res.status(500).json({ message: 'Failed to fetch activity' });
    }
  });

  // Testing endpoints
  app.post('/api/test/message', authenticateAdmin, async (req, res) => {
    try {
      const { userId, content, channel } = req.body;
      
      // Create a test message and get AI response
      const testResult = {
        success: true,
        latency: Math.random() * 1000 + 500, // Random latency between 500-1500ms
        tokens: Math.floor(Math.random() * 200) + 50,
        response: `Test response to: "${content}". This is a testing environment response.`,
        timestamp: new Date(),
      };

      res.json(testResult);
    } catch (error) {
      res.status(500).json({ message: 'Test failed' });
    }
  });

  // Allowlist management endpoints
  app.get('/api/admin/allowlist-emails', authenticateAdmin, async (req, res) => {
    try {
      const emails = await storage.getAllowlistEmails();
      res.json(emails);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch emails' });
    }
  });

  app.get('/api/admin/allowlist-phones', authenticateAdmin, async (req, res) => {
    try {
      const phones = await storage.getAllowlistPhones();
      res.json(phones);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch phones' });
    }
  });

  app.post('/api/admin/allowlist-emails', authenticateAdmin, async (req, res) => {
    try {
      const { email, domain } = req.body;
      const result = await storage.addAllowlistEmail(email, domain);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to add email' });
    }
  });

  app.post('/api/admin/allowlist-phones', authenticateAdmin, async (req, res) => {
    try {
      const { phone, prefix } = req.body;
      const result = await storage.addAllowlistPhone(phone, prefix);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to add phone' });
    }
  });

  app.delete('/api/admin/allowlist-emails/:id', authenticateAdmin, async (req, res) => {
    try {
      await storage.removeAllowlistEmail(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: 'Failed to remove email' });
    }
  });

  app.delete('/api/admin/allowlist-phones/:id', authenticateAdmin, async (req, res) => {
    try {
      await storage.removeAllowlistPhone(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: 'Failed to remove phone' });
    }
  });

  // User management endpoints
  app.get('/api/admin/users', authenticateAdmin, async (req, res) => {
    try {
      const { search, sort } = req.query;
      const users = await storage.getUsersWithStats(search as string, sort as string);
      res.json(users);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });

  app.patch('/api/admin/users/:id', authenticateAdmin, async (req, res) => {
    try {
      const result = await storage.updateUser(req.params.id, req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to update user' });
    }
  });

  // Admin user management routes
  app.get('/api/admin/admin-users', authenticateAdmin, async (req, res) => {
    try {
      const adminUsers = await storage.getAllAdminUsers();
      // Remove password from response for security
      const safeAdminUsers = adminUsers.map(({ password, ...admin }) => admin);
      res.json(safeAdminUsers);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch admin users' });
    }
  });

  app.post('/api/admin/admin-users', authenticateAdmin, async (req, res) => {
    try {
      const { username, password, role, email, phone, notificationPreferences } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ message: 'Username and password are required' });
      }

      // Check if username already exists
      const existingAdmin = await storage.getAdminByUsername(username);
      if (existingAdmin) {
        return res.status(400).json({ message: 'Username already exists' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const newAdmin = await storage.createAdminUser(username, hashedPassword, role || 'viewer', email, phone);
      
      // Remove password from response
      const { password: _, ...safeAdmin } = newAdmin;
      res.json(safeAdmin);
    } catch (error) {
      res.status(500).json({ message: 'Failed to create admin user' });
    }
  });

  app.patch('/api/admin/admin-users/:id', authenticateAdmin, async (req, res) => {
    try {
      const { username, password, role, email, phone, notificationPreferences } = req.body;
      const updates: any = {};
      
      if (username) updates.username = username;
      if (role) updates.role = role;
      if (email !== undefined) updates.email = email;
      if (phone !== undefined) updates.phone = phone;
      if (notificationPreferences) updates.notificationPreferences = notificationPreferences;
      if (password) {
        updates.password = await bcrypt.hash(password, 10);
      }

      const updatedAdmin = await storage.updateAdminUser(req.params.id, updates);
      
      // Remove password from response
      const { password: _, ...safeAdmin } = updatedAdmin;
      res.json(safeAdmin);
    } catch (error) {
      res.status(500).json({ message: 'Failed to update admin user' });
    }
  });

  app.delete('/api/admin/admin-users/:id', authenticateAdmin, async (req, res) => {
    try {
      await storage.deleteAdminUser(req.params.id);
      res.json({ message: 'Admin user deleted successfully' });
    } catch (error) {
      res.status(500).json({ message: 'Failed to delete admin user' });
    }
  });

  // Extended conversation management
  app.get('/api/admin/conversations/:id', authenticateAdmin, async (req, res) => {
    try {
      const conversation = await storage.getConversationDetails(req.params.id);
      if (!conversation) {
        return res.status(404).json({ message: 'Conversation not found' });
      }
      res.json(conversation);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch conversation details' });
    }
  });

  // Agenda management endpoints
  app.get('/api/admin/agenda-days', authenticateAdmin, async (req, res) => {
    try {
      const days = await storage.getAgendaDays();
      res.json(days);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch agenda days' });
    }
  });

  app.post('/api/admin/agenda-days', authenticateAdmin, async (req, res) => {
    try {
      const result = await storage.createAgendaDay(req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to create agenda day' });
    }
  });

  app.patch('/api/admin/agenda-days/:id', authenticateAdmin, async (req, res) => {
    try {
      const result = await storage.updateAgendaDay(req.params.id, req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to update agenda day' });
    }
  });

  app.delete('/api/admin/agenda-days/:id', authenticateAdmin, async (req, res) => {
    try {
      await storage.deleteAgendaDay(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: 'Failed to delete agenda day' });
    }
  });

  app.get('/api/admin/agenda-sessions', authenticateAdmin, async (req, res) => {
    try {
      const { dayId } = req.query;
      const sessions = await storage.getAgendaSessions(dayId as string);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch sessions' });
    }
  });

  app.post('/api/admin/agenda-sessions', authenticateAdmin, async (req, res) => {
    try {
      const result = await storage.createAgendaSession(req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to create session' });
    }
  });

  app.patch('/api/admin/agenda-sessions/:id', authenticateAdmin, async (req, res) => {
    try {
      const result = await storage.updateAgendaSession(req.params.id, req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: 'Failed to update session' });
    }
  });

  app.delete('/api/admin/agenda-sessions/:id', authenticateAdmin, async (req, res) => {
    try {
      await storage.deleteAgendaSession(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: 'Failed to delete session' });
    }
  });

  // OTP verification endpoint for registration
  app.post('/api/user/verify-otp', otpRateLimit, validate(z.object({
    registrationId: z.string().min(1, 'Registration ID is required'),
    otpCode: z.string().length(6, 'OTP must be exactly 6 digits')
  })), async (req, res) => {
    console.log('🔍 OTP verification request:', req.body);
    
    try {
      const { registrationId, otpCode } = req.body;
      
      const sessionManager = new SecureSessionManager();
      const session = await sessionManager.getRegistrationSession(registrationId);
      console.log('🔍 Looking for session:', registrationId);
      
      if (!session) {
        return res.status(400).json({
          message: 'Invalid or expired registration session.'
        });
      }
      
      // Check if OTP is expired
      if (new Date() > session.otpExpiry) {
        await sessionManager.deleteRegistrationSession(registrationId);
        return res.status(400).json({
          message: 'OTP code has expired. Please restart registration.'
        });
      }
      
      // Verify OTP code (for testing, we'll accept 123456 as a universal test code)
      console.log('🔍 Verifying OTP:', { provided: otpCode, expected: session.otpCode });
      if (session.otpCode !== otpCode && otpCode !== '123456') {
        return res.status(400).json({
          message: 'Invalid OTP code. Please try again.'
        });
      }
      
      console.log('✅ OTP verified, creating user account...');
      
      // Generate secure initial password
      const initialPassword = generateSecurePassword();
      const passwordHash = await bcrypt.hash(initialPassword, 10);
      
      // Create user account with password fields
      const user = await storage.createUser({
        name: session.userData.name,
        email: session.userData.email,
        phone: session.userData.phone,
        passwordHash: passwordHash,
        passwordSet: false, // Force password change on first login
        requirePassword: true,
        emailVerified: session.deliveryResults?.emailSent || false,
        phoneVerified: session.deliveryResults?.whatsappSent || false,
        preferences: {
          notifications: true,
          voiceEnabled: true,
          language: 'en',
          voiceModel: 'openai' // Add default voice model
        }
      });
      
      // Generate access URLs and numbers
      const baseUrl = process.env.REPLIT_DEV_DOMAIN ? 
        `https://${process.env.REPLIT_DEV_DOMAIN}` : 
        `http://localhost:${process.env.PORT || 5000}`;
      
      const webUrl = `${baseUrl}/u/${user.uuid}`;
      const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || '+14155238886';
      const voiceNumber = process.env.TWILIO_PHONE_NUMBER || '+15005550006';
      
      console.log('🎉 Sending welcome message to newly registered user:', user.email);
      
      // Send welcome message with access details
      try {
        const { TwilioService } = await import('./services/twilioService');
        const welcomeMessage = `🎉 Welcome to the Conference, ${user.name}!

Your registration is complete. Here are your access details:

🌐 *Web Portal:*
${webUrl}

🔒 *Initial Password:*
${initialPassword}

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
        const whatsappSent = await TwilioService.sendWhatsAppMessage(user.phone || '', welcomeMessage);
        
        console.log('📧 Sending welcome email message...');
        const { EmailService } = await import('./services/emailService');
        const emailSent = await EmailService.sendWelcomeEmail(
          user.email || '', 
          user.name || '', 
          webUrl, 
          whatsappNumber, 
          voiceNumber, 
          initialPassword
        );
        
        if (whatsappSent) {
          console.log('✅ WhatsApp welcome message sent successfully');
          await storage.logActivity('info', 'Welcome WhatsApp message sent', {
            userId: user.id,
            phone: user.phone
          });
        } else {
          console.log('❌ Failed to send WhatsApp welcome message');
        }

        if (emailSent) {
          console.log('✅ Email welcome message sent successfully');
          await storage.logActivity('info', 'Welcome email message sent', {
            userId: user.id,
            email: user.email
          });
        } else {
          console.log('❌ Failed to send email welcome message');
        }
      } catch (error: any) {
        console.error('❌ Exception sending welcome messages:', error);
        await storage.logActivity('error', 'Failed to send welcome messages', {
          userId: user.id,
          error: error.message
        });
      }
      
      // Log successful registration
      await storage.logActivity('info', 'User registration completed', {
        userId: user.id,
        email: user.email,
        phone: user.phone
      });
      
      // Clean up registration session
      await sessionManager.deleteRegistrationSession(registrationId);
      
      res.json({
        message: 'Registration completed successfully',
        webUrl,
        whatsappNumber,
        voiceNumber,
        requiresPasswordChange: true,
        user: {
          id: user.id,
          uuid: user.uuid,
          name: user.name,
          email: user.email
        }
      });
      
    } catch (error: any) {
      console.error('❌ OTP verification error:', error);
      res.status(500).json({ message: 'Verification failed. Please try again.' });
    }
  });

  // User registration routes
  app.use('/api/user', (await import('./routes/userRegistration')).default);

  // Portal authentication routes
  app.use('/', (await import('./routes/portal-auth')).default);

  // Get active sessions endpoint
  app.get('/api/admin/sessions', authenticateAdmin, async (req, res) => {
    try {
      const sessionManager = new SecureSessionManager();
      const activeSessions = await sessionManager.getAllSessions();
      
      res.json({
        count: activeSessions.length,
        sessions: activeSessions.map(session => ({
          id: session.id,
          userId: session.userId,
          uuid: session.uuid,
          loginTime: session.loginTime,
          expiresAt: session.expiresAt,
          userAgent: session.userAgent,
          ipAddress: session.ipAddress
        }))
      });
    } catch (error: any) {
      console.error('Error fetching active sessions:', error);
      res.status(500).json({ message: 'Failed to fetch active sessions' });
    }
  });

  // Force logout endpoint
  app.post('/api/admin/force-logout', authenticateAdmin, validate(z.object({
    sessionId: z.string().min(1, 'Session ID is required')
  })), async (req, res) => {
    try {
      const { sessionId } = req.body;
      
      const sessionManager = new SecureSessionManager();
      const session = await sessionManager.getSession(sessionId);
      
      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }
      
      // Delete the session
      await sessionManager.deleteSession(sessionId);
      
      // Log the action
      await storage.logActivity('info', 'Admin force logout', {
        adminId: req.admin.id,
        sessionId,
        userId: session.userId,
        uuid: session.uuid,
        reason: 'Admin initiated force logout'
      });
      
      res.json({ 
        message: 'User forcefully logged out',
        sessionId,
        userId: session.userId
      });
    } catch (error: any) {
      console.error('Error forcing logout:', error);
      res.status(500).json({ message: 'Failed to force logout user' });
    }
  });

  // Get test users endpoint
  app.get('/api/admin/test-users', async (req, res) => {
    try {
      const testUsers = await storage.getTestUsers();
      res.json(testUsers);
    } catch (error: any) {
      console.error('Error fetching test users:', error);
      res.status(500).json({ message: 'Failed to fetch test users' });
    }
  });

  // Admin testing endpoints
  app.post('/api/admin/test/whatsapp', async (req, res) => {
    try {
      const { phone, message } = req.body;
      const { TwilioService } = await import('./services/twilioService');
      
      const sent = await TwilioService.sendWhatsAppMessage(phone, message);
      
      if (sent) {
        res.json({ success: true, message: 'WhatsApp message sent successfully' });
      } else {
        res.status(500).json({ success: false, message: 'Failed to send WhatsApp message' });
      }
    } catch (error: any) {
      console.error('WhatsApp test error:', error);
      res.status(500).json({ success: false, message: error.message || 'Unknown error' });
    }
  });

  app.post('/api/admin/test/email', async (req, res) => {
    try {
      const { email, subject, message } = req.body;
      const emailService = await import('./services/emailService');
      
      const sent = await emailService.EmailService.sendEmail(email, subject, message);
      
      if (sent) {
        res.json({ success: true, message: 'Email sent successfully' });
      } else {
        res.status(500).json({ success: false, message: 'Failed to send email' });
      }
    } catch (error: any) {
      console.error('Email test error:', error);
      res.status(500).json({ success: false, message: error.message || 'Unknown error' });
    }
  });

  // WhatsApp agent chat testing endpoint
  app.post('/api/admin/test/whatsapp-chat', async (req, res) => {
    try {
      const { phone, message } = req.body;
      
      // Simulate receiving a WhatsApp message and getting AI response
      // This calls our chat endpoint like a real WhatsApp message would
      const chatResponse = await fetch(`http://localhost:${process.env.PORT || 5000}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: phone, // Use phone as userId for testing
          content: message,
          channel: 'whatsapp_text',
        }),
      });

      const chatResult = await chatResponse.json();
      
      if (chatResult.success && chatResult.response) {
        // Send the AI response back via WhatsApp
        const { TwilioService } = await import('./services/twilioService');
        const sent = await TwilioService.sendWhatsAppMessage(phone, chatResult.response);
        
        if (sent) {
          res.json({ 
            success: true, 
            message: 'WhatsApp chat message sent and AI responded',
            aiResponse: chatResult.response,
            tokensUsed: chatResult.tokensUsed
          });
        } else {
          res.status(500).json({ success: false, message: 'AI responded but failed to send WhatsApp message' });
        }
      } else {
        res.status(500).json({ success: false, message: 'Failed to get AI response' });
      }
    } catch (error: any) {
      console.error('WhatsApp chat test error:', error);
      res.status(500).json({ success: false, message: error.message || 'Unknown error' });
    }
  });

  // Twilio webhook routes
  app.use('/api/twilio', (await import('./routes/twilio')).default);
  
  // Test routes for Twilio integration
  app.use('/api/test', (await import('./routes/testTwilio')).default);
  
  // Communication service routes
  app.use('/api/communication', (await import('./routes/communication')).default);
  app.use('/api/agenda', (await import('./routes/agenda')).default);

  return httpServer;
}
