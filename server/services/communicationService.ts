import { TwilioService } from './twilioService';
import { EmailService } from './emailService';

export interface SendMessageRequest {
  content: string;
  method: 'email' | 'whatsapp';
  to: string;
  subject?: string;
  userId?: string;
}

export class CommunicationService {
  
  // Convert markdown to HTML for email formatting
  private static formatForEmail(content: string): string {
    let html = content
      // Convert bold **text** to <strong>text</strong>
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Convert bullet points - text to <li>text</li>
      .replace(/^- (.*$)/gm, '<li>$1</li>');
    
    // Wrap list items in <ul> tags
    html = html.replace(/(<li>.*<\/li>(?:\n<li>.*<\/li>)*)/gm, '<ul>$1</ul>');
    
    // Split into paragraphs based on double line breaks
    const paragraphs = html.split(/\n\n+/);
    
    // Process each paragraph
    const processedParagraphs = paragraphs.map(paragraph => {
      const trimmed = paragraph.trim();
      if (!trimmed) return '';
      
      // If it's already a list, don't wrap in <p>
      if (trimmed.startsWith('<ul>')) {
        return trimmed;
      }
      
      // Convert single line breaks to <br> within paragraphs
      const withBreaks = trimmed.replace(/\n/g, '<br>');
      return `<p>${withBreaks}</p>`;
    });
    
    return processedParagraphs.filter(p => p).join('\n\n');
  }

  // Format content for WhatsApp (preserve markdown-style formatting)
  private static formatForWhatsApp(content: string): string {
    return content
      // Keep bold as *text* (WhatsApp style)
      .replace(/\*\*(.*?)\*\*/g, '*$1*')
      // Keep bullet points but ensure proper spacing
      .replace(/^- /gm, '• ')
      // Ensure proper line spacing
      .replace(/\n\n/g, '\n\n')
      .trim();
  }
  /**
   * Send a message via specified communication method
   */
  static async sendMessage(request: SendMessageRequest): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
  }> {
    try {
      if (request.method === 'email') {
        const subject = request.subject || 'Message from Conference AI Assistant';
        const formattedContent = this.formatForEmail(request.content);
        const sent = await EmailService.sendEmail(request.to, subject, formattedContent);
        
        return {
          success: sent,
          messageId: sent ? `email-${Date.now()}` : undefined,
          error: sent ? undefined : 'Failed to send email'
        };
      } else if (request.method === 'whatsapp') {
        const formattedContent = this.formatForWhatsApp(request.content);
        const sent = await TwilioService.sendWhatsAppMessage(request.to, formattedContent);
        
        return {
          success: sent,
          messageId: sent ? `whatsapp-${Date.now()}` : undefined,
          error: sent ? undefined : 'Failed to send WhatsApp message'
        };
      } else {
        return {
          success: false,
          error: 'Unsupported communication method'
        };
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Communication service error'
      };
    }
  }

  /**
   * Parse AI response for communication requests
   */
  static parseForCommunicationRequests(aiResponse: string, userEmail?: string, userPhone?: string): {
    hasRequest: boolean;
    method?: 'email' | 'whatsapp';
    content?: string;
    recipient?: string;
  } {
    const emailPatterns = [
      /send this to my email/i,
      /email me this/i,
      /send via email/i,
      /email this information/i
    ];

    const whatsappPatterns = [
      /send this to my whatsapp/i,
      /whatsapp me this/i,
      /send via whatsapp/i,
      /send to whatsapp/i
    ];

    for (const pattern of emailPatterns) {
      if (pattern.test(aiResponse) && userEmail) {
        return {
          hasRequest: true,
          method: 'email',
          content: aiResponse,
          recipient: userEmail
        };
      }
    }

    for (const pattern of whatsappPatterns) {
      if (pattern.test(aiResponse) && userPhone) {
        return {
          hasRequest: true,
          method: 'whatsapp',
          content: aiResponse,
          recipient: userPhone
        };
      }
    }

    return { hasRequest: false };
  }

  /**
   * Extract content for communication from user message
   */
  static extractContentFromUserMessage(userMessage: string): {
    hasCommunicationRequest: boolean;
    method?: 'email' | 'whatsapp';
    contentToSend?: string;
  } {
    const emailRequestPatterns = [
      /send this to my email/i,
      /email me this/i,
      /send via email/i,
      /can you email this/i,
      /email it to me/i,
      /send me an email/i,
      /email this to me/i
    ];

    const whatsappRequestPatterns = [
      /send this to my whatsapp/i,
      /whatsapp me this/i,
      /send via whatsapp/i,
      /can you whatsapp this/i
    ];

    // Check for email requests
    for (const pattern of emailRequestPatterns) {
      if (pattern.test(userMessage)) {
        return {
          hasCommunicationRequest: true,
          method: 'email',
          contentToSend: "Conference information as requested from the Bellmondo Summit 2025. For full agenda details, please visit our website or contact conference staff."
        };
      }
    }

    // Check for WhatsApp requests
    for (const pattern of whatsappRequestPatterns) {
      if (pattern.test(userMessage)) {
        // Extract content before the request
        const match = userMessage.match(/(.*?)\s*(?:send this to my whatsapp|whatsapp me this|send via whatsapp|can you whatsapp this)/i);
        return {
          hasCommunicationRequest: true,
          method: 'whatsapp',
          contentToSend: match?.[1]?.trim() || userMessage
        };
      }
    }

    return { hasCommunicationRequest: false };
  }
}