import { Router } from 'express';
import { TwilioService } from '../services/twilioService';
import { OpenAIService } from '../services/openaiService';
import { storage } from '../storage';

const router = Router();

// Test WhatsApp messaging
router.post('/test-whatsapp', async (req, res) => {
  try {
    const { phone, message } = req.body;
    
    if (!phone || !message) {
      return res.status(400).json({ error: 'Phone and message are required' });
    }

    const success = await TwilioService.sendWhatsAppMessage(phone, message);
    
    if (success) {
      res.json({ 
        success: true, 
        message: 'WhatsApp message sent successfully',
        to: phone 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        error: 'Failed to send WhatsApp message' 
      });
    }
  } catch (error) {
    console.error('WhatsApp test error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error' 
    });
  }
});

// Test OpenAI service
router.post('/test-openai', async (req, res) => {
  try {
    const { message, conversationType = 'web_text' } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const response = await OpenAIService.processMessage({
      message,
      userId: 'test-user',
      conversationType,
      context: {
        user: {
          id: 'test-user',
          name: 'Test User',
          preferences: {
            language: 'en',
            voiceEnabled: true,
            notifications: true
          }
        },
        agenda: {
          currentTime: new Date().toISOString(),
          timezone: 'UTC'
        }
      }
    });
    
    res.json({ 
      success: true, 
      response: response.content,
      usage: response.usage
    });
  } catch (error) {
    console.error('OpenAI test error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to process OpenAI request' 
    });
  }
});

// Test Twilio client configuration
router.get('/test-config', (req, res) => {
  const hasCredentials = !!(
    process.env.TWILIO_ACCOUNT_SID && 
    process.env.TWILIO_AUTH_TOKEN && 
    process.env.TWILIO_PHONE_NUMBER && 
    process.env.TWILIO_WHATSAPP_NUMBER
  );

  const hasOpenAI = !!process.env.OPENAI_API_KEY;

  res.json({
    twilio: {
      configured: hasCredentials,
      phoneNumber: process.env.TWILIO_PHONE_NUMBER ? '***' + process.env.TWILIO_PHONE_NUMBER.slice(-4) : null,
      whatsappNumber: process.env.TWILIO_WHATSAPP_NUMBER ? '***' + process.env.TWILIO_WHATSAPP_NUMBER.slice(-4) : null
    },
    openai: {
      configured: hasOpenAI
    }
  });
});

export default router;