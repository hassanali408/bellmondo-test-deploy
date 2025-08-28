import nodemailer from 'nodemailer';

export interface EmailProvider {
  sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean>;
  isConfigured(): boolean;
  getProviderName(): string;
}

// Gmail Email Provider
class GmailProvider implements EmailProvider {
  private transporter: any;

  constructor() {
    if (this.isConfigured()) {
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD // App-specific password, not regular password
        }
      });
    }
  }

  isConfigured(): boolean {
    return !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
  }

  getProviderName(): string {
    return 'Gmail';
  }

  async sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
    if (!this.isConfigured()) {
      console.error('❌ Gmail not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD');
      return false;
    }

    try {
      console.log('📧 Sending email via Gmail to:', to);
      
      const mailOptions = {
        from: `Conference AI Assistant <${process.env.GMAIL_USER}>`,
        to,
        subject,
        html,
        text: text || html.replace(/<[^>]*>/g, '') // Strip HTML for text version
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log('✅ Gmail email sent successfully:', result.messageId);
      return true;
    } catch (error: any) {
      console.error('❌ Gmail send error:', error);
      return false;
    }
  }
}

// SendGrid Provider (for future use)
class SendGridProvider implements EmailProvider {
  isConfigured(): boolean {
    return !!process.env.SENDGRID_API_KEY;
  }

  getProviderName(): string {
    return 'SendGrid';
  }

  async sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
    // TODO: Implement SendGrid when needed
    console.log('📧 SendGrid provider not implemented yet');
    return false;
  }
}

// Resend Provider (for future use)
class ResendProvider implements EmailProvider {
  isConfigured(): boolean {
    return !!process.env.RESEND_API_KEY;
  }

  getProviderName(): string {
    return 'Resend';
  }

  async sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
    // TODO: Implement Resend when needed
    console.log('📧 Resend provider not implemented yet');
    return false;
  }
}

export class EmailService {
  private static providers: EmailProvider[] = [
    new GmailProvider(),
    new SendGridProvider(),
    new ResendProvider()
  ];

  private static getActiveProvider(): EmailProvider | null {
    // Find the first configured provider
    for (const provider of this.providers) {
      if (provider.isConfigured()) {
        return provider;
      }
    }
    return null;
  }

  static async sendOTPEmail(to: string, otpCode: string, registrationId: string): Promise<boolean> {
    const provider = this.getActiveProvider();
    if (!provider) {
      console.error('❌ No email provider configured');
      return false;
    }

    console.log(`📧 Using ${provider.getProviderName()} to send OTP email`);

    const subject = 'Conference AI Assistant - Verification Code';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Conference Verification Code</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #1a73e8; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .otp-code { background: #e8f0fe; border: 2px solid #1a73e8; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; }
          .code { font-size: 32px; font-weight: bold; color: #1a73e8; letter-spacing: 4px; }
          .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 14px; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🎤 Conference AI Assistant</h1>
          <p>Your verification code is ready</p>
        </div>
        
        <div class="content">
          <h2>Welcome to the Conference!</h2>
          <p>Please use the verification code below to complete your registration:</p>
          
          <div class="otp-code">
            <div class="code">${otpCode}</div>
            <p><strong>This code expires in 10 minutes</strong></p>
          </div>
          
          <p>Once verified, you'll have access to:</p>
          <ul>
            <li><strong>Web Chat & Voice</strong> - Interactive AI assistant on our portal</li>
            <li><strong>WhatsApp Chat</strong> - Ask questions anytime via WhatsApp</li>
            <li><strong>Voice Calls</strong> - Speak directly with the AI assistant</li>
          </ul>
          
          <p>If you didn't request this verification, please ignore this email.</p>
          
          <div class="footer">
            <p><strong>Conference AI Assistant Team</strong></p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await provider.sendEmail(to, subject, html);
  }

  static async sendWelcomeEmail(to: string, name: string, webUrl: string, whatsappNumber: string, voiceNumber: string, initialPassword?: string): Promise<boolean> {
    const provider = this.getActiveProvider();
    if (!provider) {
      console.error('❌ No email provider configured');
      return false;
    }

    console.log(`📧 Using ${provider.getProviderName()} to send welcome email`);

    const subject = 'Welcome to Conference AI Assistant - Your Access Details';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to Conference AI Assistant</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #1a73e8; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .access-card { background: white; border: 1px solid #ddd; border-radius: 8px; padding: 20px; margin: 15px 0; }
          .access-title { color: #1a73e8; font-weight: bold; font-size: 18px; margin-bottom: 10px; }
          .access-link { background: #1a73e8; color: white; padding: 12px 20px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 10px 0; }
          .phone-number { font-size: 18px; font-weight: bold; color: #1a73e8; }
          .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 14px; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🎤 Welcome ${name}!</h1>
          <p>Your Conference AI Assistant is ready</p>
        </div>
        
        <div class="content">
          <p>Congratulations! Your registration is complete. Here are your access details for the Conference AI Assistant:</p>
          
          <div class="access-card">
            <div class="access-title">🌐 Web Chat & Voice Portal</div>
            <p>Access your personal AI assistant dashboard with text and voice chat capabilities:</p>
            <a href="${webUrl}" class="access-link">Open Your Portal</a>
            <p><small>Bookmark this link for easy access throughout the conference.</small></p>
            ${initialPassword ? `
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin-top: 15px;">
              <div style="color: #856404; font-weight: bold; margin-bottom: 10px;">🔒 Portal Access Credentials</div>
              <p style="margin: 5px 0;"><strong>Initial Password:</strong> <code style="background: #f8f9fa; padding: 2px 6px; border-radius: 3px;">${initialPassword}</code></p>
              <p style="margin: 5px 0; font-size: 14px; color: #856404;"><strong>⚠️ Important:</strong> You'll be asked to change this password on first login.</p>
              <p style="margin: 5px 0; font-size: 14px; color: #856404;"><strong>Security Tips:</strong></p>
              <ul style="margin: 5px 0; padding-left: 20px; font-size: 14px; color: #856404;">
                <li>Keep your portal URL private</li>
                <li>Don't share your password</li>
                <li>Change your password immediately after first login</li>
                <li>Use a strong, unique password</li>
              </ul>
            </div>
            ` : ''}
          </div>
          
          <div class="access-card">
            <div class="access-title">📱 WhatsApp Chat</div>
            <p>Chat with the AI assistant directly through WhatsApp:</p>
            <div class="phone-number">${whatsappNumber}</div>
            <p><small>Send any message to start chatting with your AI assistant.</small></p>
          </div>
          
          <div class="access-card">
            <div class="access-title">📞 Voice Calls</div>
            <p>Call and speak directly with the AI assistant:</p>
            <div class="phone-number">${voiceNumber}</div>
            <p><small>Available 24/7 throughout the conference.</small></p>
          </div>
          
          <h3>What can your AI assistant help with?</h3>
          <ul>
            <li>Conference schedule and agenda information</li>
            <li>Speaker details and session recommendations</li>
            <li>Venue information and directions</li>
            <li>General conference questions</li>
            <li>Networking opportunities</li>
          </ul>
          
          <p><strong>Your AI assistant is available 24/7 across all channels!</strong></p>
          
          <div class="footer">
            <p><strong>Conference AI Assistant Team</strong></p>
            <p>Need help? Contact our support team or simply ask your AI assistant!</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await provider.sendEmail(to, subject, html);
  }

  static getConfiguredProvider(): string | null {
    const provider = this.getActiveProvider();
    return provider ? provider.getProviderName() : null;
  }

  static isConfigured(): boolean {
    return this.getActiveProvider() !== null;
  }

  static async sendEmail(to: string, subject: string, message: string): Promise<boolean> {
    const provider = this.getActiveProvider();
    if (!provider) {
      console.error('❌ No email provider configured');
      return false;
    }

    console.log(`📧 Using ${provider.getProviderName()} to send email`);
    return await provider.sendEmail(to, subject, message);
  }
}