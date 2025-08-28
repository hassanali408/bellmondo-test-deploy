import { Router } from 'express';
import { TwilioService, type TwilioMessage, type TwilioVoiceCall, twilioClient } from '../services/twilioService';
import { storage } from '../storage';
import { OpenAIService } from '../services/openaiService';
import type { InsertConversation, ConversationType } from '@shared/schema';

const router = Router();

// WhatsApp webhook endpoint
router.post('/whatsapp', async (req, res) => {
  try {
    const message: TwilioMessage = req.body;
    console.log('WhatsApp message received:', message);

    if (!message.Body || !message.From) {
      return res.status(400).send('Invalid message format');
    }

    const userPhone = TwilioService.normalizePhoneNumber(message.From);
    const messageContent = message.Body.trim();

    // Find or create user based on phone number
    let user = await storage.getUserByPhone(userPhone);
    if (!user) {
      // Create new user with phone number
      user = await storage.createUser({
        name: `WhatsApp User ${userPhone.slice(-4)}`,
        phone: userPhone,
        email: `whatsapp${userPhone.replace(/[^\d]/g, '')}@temp.com`,
        preferences: {
          language: 'en',
          voiceEnabled: false,
          notifications: true,
          voiceModel: 'openai' // Add default voice model
        }
      });
    }

    // Get conversation context
    const conversationContext = await storage.getRecentConversationContext(user.id, 5);

    // Process message with OpenAI
    const aiResponse = await OpenAIService.processMessage({
      message: messageContent,
      userId: user.id,
      conversationType: 'whatsapp_text',
      context: {
        user: {
          id: user.id,
          name: user.name || '',
          preferences: user.preferences || {}
        },
        recentContext: conversationContext,
        agenda: {
          currentTime: new Date().toISOString(),
          timezone: 'UTC'
        }
      }
    });

    // Store conversation
    const conversationData: InsertConversation = {
      userId: user.id,
      channel: 'whatsapp_text',
      status: 'active',
      metadata: {
        twilioMessageSid: message.MessageSid,
        phoneNumber: userPhone,
        tokenUsage: aiResponse.usage
      }
    };

    const conversation = await storage.createConversation(conversationData);

    // Store messages
    await storage.createMessage({
      conversationId: conversation.id,
      direction: 'inbound',
      content: messageContent,
      channel: 'whatsapp_text',
    });

    await storage.createMessage({
      conversationId: conversation.id,
      direction: 'outbound',
      content: aiResponse.content,
      channel: 'whatsapp_text',
      tokenUsage: aiResponse.usage?.totalTokens,
    });

    // Send response via WhatsApp
    const sent = await TwilioService.sendWhatsAppMessage(userPhone, aiResponse.content);
    
    if (sent) {
      console.log(`WhatsApp response sent to ${userPhone}`);
      res.status(200).send('Message processed successfully');
    } else {
      res.status(500).send('Failed to send response');
    }

  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    res.status(500).send('Internal server error');
  }
});

// Voice call webhook endpoint - initial call
router.post('/voice/start', async (req, res) => {
  try {
    const call: TwilioVoiceCall = req.body;
    console.log('Voice call received:', call);

    const userPhone = TwilioService.normalizePhoneNumber(call.From);

    // Find or create user
    let user = await storage.getUserByPhone(userPhone);
    if (!user) {
      user = await storage.createUser({
        name: `Voice User ${userPhone.slice(-4)}`,
        phone: userPhone,
        email: `voice${userPhone.replace(/[^\d]/g, '')}@temp.com`,
        preferences: {
          language: 'en',
          voiceEnabled: true,
          notifications: true,
          voiceModel: 'openai' // Add default voice model
        }
      });
    }

    // Generate greeting message
    const greeting = `Hello ${user.name}! I'm your AI conference assistant for the Bellmondo Summit 2025. I can help you with session information, schedules, speakers, and networking opportunities. What would you like to know about the conference?`;

    // Store initial conversation
    const conversationData: InsertConversation = {
      userId: user.id,
      channel: 'twilio_voice',
      status: 'active',
      metadata: {
        callSid: call.CallSid,
        phoneNumber: userPhone,
      }
    };

    const conversation = await storage.createConversation(conversationData);

    // Store greeting messages
    await storage.createMessage({
      conversationId: conversation.id,
      direction: 'inbound',
      content: '[Call initiated]',
      channel: 'twilio_voice',
    });

    await storage.createMessage({
      conversationId: conversation.id,
      direction: 'outbound',
      content: greeting,
      channel: 'twilio_voice',
    });

    // Return TwiML response
    const twiml = TwilioService.generateTwiMLResponse(greeting, true);
    
    res.type('text/xml');
    res.send(twiml);

  } catch (error) {
    console.error('Voice call webhook error:', error);
    const errorTwiml = TwilioService.generateTwiMLResponse(
      'Sorry, there was an error connecting to the conference assistant. Please try again later.',
      false
    );
    res.type('text/xml');
    res.send(errorTwiml);
  }
});

// Voice call webhook endpoint - process speech input
router.post('/voice/process', async (req, res) => {
  try {
    const { CallSid, From, SpeechResult } = req.body;
    console.log('Voice input received:', { CallSid, From, SpeechResult });

    if (!SpeechResult) {
      const noInputTwiml = TwilioService.generateTwiMLResponse(
        'I didn\'t catch that. Could you please repeat your question?',
        true
      );
      res.type('text/xml');
      return res.send(noInputTwiml);
    }

    const userPhone = TwilioService.normalizePhoneNumber(From);
    const spokenText = SpeechResult.trim();

    // Check for goodbye/exit phrases
    if (/^(goodbye|bye|thank you|thanks|end call|hang up)$/i.test(spokenText)) {
      const goodbyeTwiml = TwilioService.generateTwiMLResponse(
        'Thank you for using the conference assistant! Have a great day at the Bellmondo Summit. Goodbye!',
        false
      );
      res.type('text/xml');
      return res.send(goodbyeTwiml);
    }

    // Find user
    const user = await storage.getUserByPhone(userPhone);
    if (!user) {
      const errorTwiml = TwilioService.generateTwiMLResponse(
        'Sorry, I couldn\'t find your user information. Please try calling again.',
        false
      );
      res.type('text/xml');
      return res.send(errorTwiml);
    }

    // Get conversation context
    const conversationContext = await storage.getRecentConversationContext(user.id, 3);

    // Process with OpenAI
    const aiResponse = await OpenAIService.processMessage({
      message: spokenText,
      userId: user.id,
      conversationType: 'twilio_voice',
      context: {
        user: {
          id: user.id,
          name: user.name || '',
          preferences: user.preferences || {}
        },
        recentContext: conversationContext,
        agenda: {
          currentTime: new Date().toISOString(),
          timezone: 'UTC'
        }
      }
    });

    // Find the active conversation for this call
    const activeConversation = await storage.getConversationsByUser(user.uuid); // Fix: use user.uuid instead of user.id
    const currentConversation = activeConversation.find(c => 
      c.channel === 'twilio_voice' && 
      c.status === 'active' &&
      c.metadata?.callSid === CallSid
    );

    if (currentConversation) {
      // Store conversation messages
      await storage.createMessage({
        conversationId: currentConversation.id,
        direction: 'inbound',
        content: spokenText,
        channel: 'twilio_voice',
      });

      await storage.createMessage({
        conversationId: currentConversation.id,
        direction: 'outbound',
        content: aiResponse.content,
        channel: 'twilio_voice',
        tokenUsage: aiResponse.usage?.totalTokens,
      });
    }

    // Generate TwiML response
    const twiml = TwilioService.generateTwiMLResponse(aiResponse.content, true);
    
    res.type('text/xml');
    res.send(twiml);

  } catch (error) {
    console.error('Voice processing error:', error);
    const errorTwiml = TwilioService.generateTwiMLResponse(
      'Sorry, I encountered an error processing your request. Could you please try again?',
      true
    );
    res.type('text/xml');
    res.send(errorTwiml);
  }
});

// Status callback endpoint for call events
router.post('/status', (req, res) => {
  const { CallSid, CallStatus, From } = req.body;
  console.log(`Call ${CallSid} from ${From} status: ${CallStatus}`);
  res.status(200).send('OK');
});

router.post('/initiate-call', async (req, res) => {
  try {
    const { to, userId, userName } = req.body;
    
    if (!to || !userId) {
      return res.status(400).json({ error: 'Phone number and user ID are required' });
    }

    // Validate phone number format
    const normalizedPhone = TwilioService.normalizePhoneNumber(to);
    
    // Create a webhook URL for this call
    // For development, use ngrok URL or your actual public domain
    const webhookUrl = process.env.TWILIO_WEBHOOK_URL || `${req.protocol}://${req.get('host')}/api/twilio/voice`;
    
    // Initiate the call using Twilio service
    const callSid = await TwilioService.makeVoiceCall(normalizedPhone, webhookUrl);
    
    if (!callSid) {
      return res.status(500).json({ error: 'Failed to initiate call' });
    }

    // Create a new conversation for this call
    const conversation = await storage.createConversation({
      userId: userId,
      channel: 'twilio_voice',
      status: 'active',
      metadata: {
        callSid: callSid,
        phoneNumber: normalizedPhone,
      }
    });

    // Store initial system message
    await storage.createMessage({
      conversationId: conversation.id,
      direction: 'outbound',
      content: `Initiating call to ${normalizedPhone}`,
      channel: 'twilio_voice',
    });

    console.log(`Call initiated: ${callSid} to ${normalizedPhone}`);
    
    res.json({
      success: true,
      callSid: callSid,
      conversationId: conversation.id,
      message: 'Call initiated successfully'
    });

  } catch (error) {
    console.error('Call initiation error:', error);
    res.status(500).json({ 
      error: 'Failed to initiate call',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Endpoint to check call status
router.post('/call-status', async (req, res) => {
  try {
    const { callSid } = req.body;
    
    if (!callSid) {
      return res.status(400).json({ error: 'Call SID is required' });
    }

    if (!twilioClient) {
      return res.status(500).json({ error: 'Twilio client not available' });
    }

    // Get call details from Twilio
    const call = await twilioClient.calls(callSid).fetch();
    
    console.log(`Call ${callSid} status: ${call.status}`);
    
    res.json({
      success: true,
      status: call.status,
      duration: call.duration,
      timestamp: new Date()
    });

  } catch (error) {
    console.error('Call status check error:', error);
    res.status(500).json({ 
      error: 'Failed to check call status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Endpoint to end an active call
router.post('/end-call', async (req, res) => {
  try {
    const { callSid } = req.body;
    
    if (!callSid) {
      return res.status(400).json({ error: 'Call SID is required' });
    }

    if (!twilioClient) {
      return res.status(500).json({ error: 'Twilio client not available' });
    }

    // End the call using Twilio
    await twilioClient.calls(callSid).update({ status: 'completed' });
    
    // Update conversation status
    const conversations = await storage.getConversationsByUser(req.body.userId || 'unknown');
    const activeCall = conversations.find(c => 
      c.metadata?.callSid === callSid && c.status === 'active'
    );
    
    if (activeCall) {
      await storage.updateConversationStatus(activeCall.id, 'completed');
      
      // Store call end message
      await storage.createMessage({
        conversationId: activeCall.id,
        direction: 'outbound',
        content: 'Call ended by user',
        channel: 'twilio_voice',
      });
    }

    console.log(`Call ended: ${callSid}`);
    
    res.json({
      success: true,
      message: 'Call ended successfully'
    });

  } catch (error) {
    console.error('Call ending error:', error);
    res.status(500).json({ 
      error: 'Failed to end call',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;