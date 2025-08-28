import { Router } from 'express';
import { storage } from '../storage';

const router = Router();

/**
 * ElevenLabs webhook endpoints for voice chat tool calling
 * These endpoints are called by ElevenLabs when users trigger tools during voice conversations
 */

// Webhook for sending emails during voice chat
router.post('/send-email', async (req, res) => {
  try {
    const { userId, subject, message, conversationId } = req.body;
    
    if (!userId || !subject || !message) {
      return res.status(400).json({ 
        error: 'Missing required fields: userId, subject, message' 
      });
    }

    // Get user details and validate email
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.email) {
      return res.status(400).json({ 
        error: 'User does not have an email address registered' 
      });
    }

    if (!user.emailVerified) {
      return res.status(400).json({ 
        error: 'User email address is not verified. Please verify email first.' 
      });
    }

    // Send the email to the user's verified email address
    const { EmailService } = await import('../services/emailService');
    const emailService = new EmailService();
    const success = await emailService.sendEmail({
      to: user.email,
      subject: subject,
      text: message,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h3 style="color: #333;">${subject}</h3>
          <p style="white-space: pre-wrap;">${message}</p>
          <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 14px;">
            Sent via Conference AI Assistant Voice Chat<br>
            To: ${user.name || user.email}<br>
            ${conversationId ? `Conversation ID: ${conversationId}` : ''}
          </p>
        </div>
      `
    });

    if (success) {
      // Log the action for admin tracking
      console.log(`📧 Voice chat email sent to ${user.name || user.id} (${user.email}): ${subject}`);
      
      res.json({ 
        success: true, 
        message: `Email sent successfully to your registered email address (${user.email})`,
        recipient: user.email,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({ 
        error: 'Failed to send email. Please check email configuration.' 
      });
    }
  } catch (error) {
    console.error('ElevenLabs email webhook error:', error);
    res.status(500).json({ 
      error: 'Internal server error while sending email' 
    });
  }
});

// Webhook for sending WhatsApp messages during voice chat
router.post('/send-whatsapp', async (req, res) => {
  try {
    const { userId, message, conversationId } = req.body;
    
    if (!userId || !message) {
      return res.status(400).json({ 
        error: 'Missing required fields: userId, message' 
      });
    }

    // Get user details and validate phone
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.phone) {
      return res.status(400).json({ 
        error: 'User does not have a phone number registered' 
      });
    }

    if (!user.phoneVerified) {
      return res.status(400).json({ 
        error: 'User phone number is not verified. Please verify WhatsApp first.' 
      });
    }

    // Send WhatsApp message to user's verified phone
    const { TwilioService } = await import('../services/twilioService');
    const twilioService = new TwilioService();
    const success = await twilioService.sendWhatsApp(user.phone, message);

    if (success) {
      // Log the action for admin tracking
      console.log(`📱 Voice chat WhatsApp sent to ${user.name || user.id} (${user.phone}): ${message.substring(0, 50)}...`);
      
      res.json({ 
        success: true, 
        message: `WhatsApp message sent successfully to your registered number (${user.phone})`,
        recipient: user.phone,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({ 
        error: 'Failed to send WhatsApp message. Please check Twilio configuration.' 
      });
    }
  } catch (error) {
    console.error('ElevenLabs WhatsApp webhook error:', error);
    res.status(500).json({ 
      error: 'Internal server error while sending WhatsApp message' 
    });
  }
});

// Webhook for escalating to admin during voice chat
router.post('/escalate-to-admin', async (req, res) => {
  try {
    const { userId, issue, priority = 'medium', conversationId, context } = req.body;
    
    if (!userId || !issue) {
      return res.status(400).json({ 
        error: 'Missing required fields: userId, issue' 
      });
    }

    // Get user details
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Create support ticket
    const { ChatFeedbackService } = await import('../services/chatFeedbackService');
    const chatFeedbackService = new ChatFeedbackService();
    const ticket = await chatFeedbackService.createSupportTicket({
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      userPhone: user.phone,
      issue: issue,
      priority: priority as 'low' | 'medium' | 'high' | 'urgent',
      channel: 'web_voice',
      conversationId: conversationId,
      context: context || 'Escalated from ElevenLabs voice chat'
    });

    // Log the escalation
    console.log(`🚨 Voice chat escalation by ${user.name || user.id}: ${issue} (Priority: ${priority})`);
    
    res.json({ 
      success: true, 
      message: `Support ticket created successfully. Ticket ID: ${ticket.id}`,
      ticketId: ticket.id,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('ElevenLabs escalation webhook error:', error);
    res.status(500).json({ 
      error: 'Internal server error while creating support ticket' 
    });
  }
});

// Webhook for getting user context/information during voice chat
router.post('/get-user-context', async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({ error: 'Missing required field: userId' });
    }

    // Get user details
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get recent conversations for context (enhanced for debug)
    let conversationHistory = '';
    let debugInfo = {};
    try {
      const conversationsByUuid = await storage.getConversationsByUser(userId);
      const conversationsById = user ? await storage.getConversationsByUser(user.id) : [];
      const allConversations = [...conversationsByUuid, ...conversationsById];
      
      debugInfo = {
        conversationsByUuid: conversationsByUuid.length,
        conversationsById: conversationsById.length,
        totalConversations: allConversations.length,
        channels: allConversations.map(c => c.channel),
        conversationIds: allConversations.map(c => c.id)
      };
      
      const textConversations = allConversations.filter(c => c.channel === 'web_text');
      if (textConversations.length > 0) {
        const messages = await storage.getMessagesByConversation(textConversations[0].id);
        const recentMessages = messages.slice(-8); // Last 8 messages for better context
        conversationHistory = recentMessages.map(msg => 
          `${msg.direction === 'inbound' ? 'User' : 'Assistant'}: ${msg.content}`
        ).join('\n');
      }
    } catch (historyError) {
      console.error('Error fetching conversation history in webhook:', historyError);
      debugInfo = { error: historyError.message };
    }

    // Enhanced debug logging for voice chat context
    console.log(`🎙️ ElevenLabs Voice Context Webhook Debug:`, {
      userId,
      userName: user.name || 'Unknown',
      userEmail: user.email || 'No email',
      conversationHistoryLength: conversationHistory.length,
      hasTextConversations: conversationHistory.length > 0,
      debugInfo,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified,
        isTestUser: user.isTestUser
      },
      conversationHistory,
      debugInfo,
      recentConversations: allConversations.slice(0, 5).map((conv: any) => ({
        id: conv.id,
        channel: conv.channel,
        status: conv.status,
        createdAt: conv.createdAt
      })),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('ElevenLabs user context webhook error:', error);
    res.status(500).json({ 
      error: 'Internal server error while getting user context' 
    });
  }
});

// Webhook for syncing ElevenLabs conversation to database
router.post('/sync-conversation', async (req, res) => {
  try {
    const { userId, elevenLabsConversationId, dbConversationId } = req.body;
    
    if (!userId || !elevenLabsConversationId) {
      return res.status(400).json({ 
        error: 'Missing required fields: userId, elevenLabsConversationId' 
      });
    }

    // Get user details
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Sync conversation from ElevenLabs to database
    const { ElevenLabsService } = await import('../services/elevenlabs');
    const elevenLabsService = new ElevenLabsService();
    
    const result = await elevenLabsService.syncConversationToDatabase(
      elevenLabsConversationId,
      userId,
      dbConversationId
    );

    // Log the sync for admin tracking
    console.log(`🔄 ElevenLabs conversation synced for ${user.name || user.id}: ${result.messagesSynced} messages`);
    
    res.json({ 
      success: true, 
      message: `Conversation synced successfully. ${result.messagesSynced} messages imported.`,
      conversationId: result.conversationId,
      messagesSynced: result.messagesSynced,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('ElevenLabs sync webhook error:', error);
    res.status(500).json({ 
      error: 'Internal server error while syncing conversation' 
    });
  }
});

// Health check endpoint for ElevenLabs webhook testing
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'ElevenLabs Webhooks',
    timestamp: new Date().toISOString(),
    availableEndpoints: [
      'POST /send-email',
      'POST /send-whatsapp', 
      'POST /escalate-to-admin',
      'POST /get-user-context',
      'POST /sync-conversation'
    ]
  });
});

export default router;