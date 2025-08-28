import twilio from 'twilio';
import type { ConversationType } from '@shared/schema';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
const twilioWhatsAppNumber = process.env.TWILIO_WHATSAPP_NUMBER;

if (!accountSid || !authToken || !twilioPhoneNumber) {
  console.warn('Twilio credentials not found. Twilio features will be disabled.');
}

export const twilioClient = accountSid && authToken ? twilio(accountSid, authToken) : null;

export interface TwilioMessage {
  From: string;
  To: string;
  Body: string;
  MessageSid?: string;
  AccountSid?: string;
}

export interface TwilioVoiceCall {
  From: string;
  To: string;
  CallSid: string;
  AccountSid?: string;
  CallStatus?: string;
}

export class TwilioService {
  
  static async sendWhatsAppOTP(to: string, otpCode: string): Promise<boolean> {
    console.log('🔧 TwilioService.sendWhatsAppOTP called for new registration:', { to, otpCode });
    
    if (!twilioClient) {
      console.error('❌ Twilio client not initialized. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN');
      return false;
    }
    
    if (!twilioWhatsAppNumber) {
      console.error('❌ Twilio WhatsApp number not configured. Check TWILIO_WHATSAPP_NUMBER');
      return false;
    }

    // First attempt: Try using an approved WhatsApp template (if we have one)
    const templateSid = process.env.TWILIO_WHATSAPP_TEMPLATE_SID; // You'd set this if you have an approved template
    
    if (templateSid) {
      try {
        console.log('📋 Attempting approved WhatsApp template message...');
        
        const result = await twilioClient.messages.create({
          contentSid: templateSid,
          contentVariables: JSON.stringify({
            "1": otpCode,
            "2": "10"  // minutes
          }),
          from: `whatsapp:${twilioWhatsAppNumber}`,
          to: `whatsapp:${to}`
        });
        
        console.log('✅ WhatsApp template message sent successfully:', {
          sid: result.sid,
          status: result.status
        });
        return true;
      } catch (templateError: any) {
        console.error('❌ Approved template failed:', templateError);
      }
    }

    // Second attempt: Try regular WhatsApp message (may fail due to 24-hour window)
    console.log('📱 No WhatsApp template available, trying regular message...');
    try {
      const result = await twilioClient.messages.create({
        body: `Conference AI Assistant: Your verification code is ${otpCode}. This code expires in 10 minutes.`,
        from: `whatsapp:${twilioWhatsAppNumber}`,
        to: `whatsapp:${to}`
      });
      
      console.log('✅ WhatsApp regular message sent successfully:', result.sid);
      return true;
    } catch (whatsappError: any) {
      console.log('❌ WhatsApp message failed (likely 24-hour window):', whatsappError.code);
      
      // Third attempt: Fall back to SMS
      console.log('📱 Falling back to SMS...');
      return await this.sendSMS(to, `Conference AI Assistant: Your verification code is ${otpCode}. This code expires in 10 minutes.`);
    }
  }
  
  static async sendWhatsAppMessage(to: string, message: string): Promise<boolean> {
    console.log('🔧 TwilioService.sendWhatsAppMessage called with:', { to, messageLength: message.length });
    
    if (!twilioClient) {
      console.error('❌ Twilio client not initialized. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN');
      return false;
    }
    
    if (!twilioWhatsAppNumber) {
      console.error('❌ Twilio WhatsApp number not configured. Check TWILIO_WHATSAPP_NUMBER');
      return false;
    }

    console.log('✅ Twilio credentials configured:', { 
      accountSid: accountSid ? 'SET' : 'MISSING',
      authToken: authToken ? 'SET' : 'MISSING',
      whatsappNumber: twilioWhatsAppNumber 
    });

    try {
      const fromNumber = `whatsapp:${twilioWhatsAppNumber}`;
      const toNumber = `whatsapp:${to}`;
      
      console.log('📤 Creating Twilio message:', { from: fromNumber, to: toNumber });
      
      const result = await twilioClient.messages.create({
        body: message,
        from: fromNumber,
        to: toNumber
      });
      
      console.log(`✅ WhatsApp message sent successfully:`, { 
        sid: result.sid,
        status: result.status,
        to: result.to,
        from: result.from
      });
      return true;
    } catch (error: any) {
      console.error('❌ Error sending WhatsApp message:', {
        error: error.message,
        code: error.code,
        moreInfo: error.moreInfo,
        status: error.status
      });
      
      // Check if it's the 24-hour window error (WhatsApp Business API restriction)
      if (error.code === 63016) {
        console.log('🕐 24-hour window expired, user needs to initiate contact first');
        console.log('💡 Suggestion: User should send any message to this WhatsApp number to restart the 24-hour window');
        return false; // We'll handle this gracefully in the calling code
      }
      
      return false;
    }
  }

  static async sendSMS(to: string, message: string): Promise<boolean> {
    if (!twilioClient || !twilioPhoneNumber) {
      console.error('Twilio client or phone number not configured');
      return false;
    }

    try {
      const result = await twilioClient.messages.create({
        body: message,
        from: twilioPhoneNumber,
        to: to
      });
      
      console.log(`SMS sent: ${result.sid}`);
      return true;
    } catch (error) {
      console.error('Error sending SMS:', error);
      return false;
    }
  }

  static async makeVoiceCall(to: string, webhookUrl: string): Promise<string | null> {
    if (!twilioClient || !twilioPhoneNumber) {
      console.error('Twilio client or phone number not configured');
      return null;
    }

    try {
      const call = await twilioClient.calls.create({
        url: webhookUrl, // TwiML webhook URL for call handling
        to: to,
        from: twilioPhoneNumber
      });
      
      console.log(`Voice call initiated: ${call.sid}`);
      return call.sid;
    } catch (error) {
      console.error('Error making voice call:', error);
      return null;
    }
  }

  static generateTwiMLResponse(message: string, continueListening: boolean = true): string {
    let twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">${message}</Say>`;

    if (continueListening) {
      twiml += `
  <Gather input="speech" action="/api/twilio/voice/process" method="POST" timeout="5" speechTimeout="2">
    <Say voice="alice">Please speak your question or say goodbye to end the call.</Say>
  </Gather>
  <Say voice="alice">I didn't hear anything. Goodbye!</Say>
  <Hangup/>`;
    } else {
      twiml += `
  <Hangup/>`;
    }

    twiml += `
</Response>`;
    
    return twiml;
  }

  static normalizePhoneNumber(phoneNumber: string): string {
    // Remove whatsapp: prefix if present
    const cleaned = phoneNumber.replace(/^whatsapp:/, '');
    
    // Ensure phone number starts with +
    if (!cleaned.startsWith('+')) {
      return `+${cleaned}`;
    }
    
    return cleaned;
  }

  static getConversationType(from: string, to: string): ConversationType {
    if (from.startsWith('whatsapp:') || to.startsWith('whatsapp:')) {
      return 'whatsapp_text';
    }
    return 'twilio_voice'; // Default for voice calls
  }

  static extractUserIdentifier(phoneNumber: string): string {
    // Create a consistent user identifier from phone number
    const normalized = this.normalizePhoneNumber(phoneNumber);
    return normalized.replace(/[^\d]/g, ''); // Remove non-digits for clean identifier
  }
}