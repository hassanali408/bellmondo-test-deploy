# Email Service Setup Guide

## Overview
The Conference AI Assistant now supports email delivery alongside WhatsApp for OTP verification and welcome messages. The system is designed with a flexible architecture that supports multiple email providers.

## Current Email Providers

### Gmail (Quick Setup - Recommended for Development)
Using Gmail with App Passwords for easy setup and testing.

#### Setup Steps:

1. **Enable 2-Factor Authentication on your Gmail account**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Enable 2-Step Verification

2. **Generate an App Password**
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" and "Other (Custom name)"
   - Name it "Conference AI Assistant"
   - Copy the 16-character password

3. **Configure Environment Variables**
   ```bash
   GMAIL_USER=your.email@gmail.com
   GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
   ```

### Future Providers (Coming Soon)

- **SendGrid**: Production-ready transactional email service
- **Resend**: Modern email API with great developer experience

## Email Features

### OTP Verification Emails
- Professional HTML template with verification code
- Clear instructions and expiration time
- Sent simultaneously with WhatsApp OTP

### Welcome Emails
- Comprehensive onboarding with all access details
- Web portal link, WhatsApp number, and voice call number
- Usage instructions for all channels

## Testing Email Setup

```bash
# Test registration with email enabled
curl -X POST http://localhost:5000/api/register \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Test",
    "lastName": "User", 
    "name": "Test User",
    "email": "test@rainventures.ai",
    "phone": "+1234567890"
  }'
```

Expected behavior:
1. OTP sent via both WhatsApp and Email
2. Response indicates both delivery channels
3. After OTP verification, welcome messages sent via both channels

## Architecture Benefits

### Easy Provider Switching
The `EmailService` class automatically detects configured providers:

```typescript
// Priority order: Gmail → SendGrid → Resend
const provider = EmailService.getActiveProvider();
```

### Graceful Fallback
- If no email provider is configured, the system continues with WhatsApp only
- Logs indicate which channels were used for each message
- Admin dashboard shows delivery statistics

### Production Migration Path
To switch to SendGrid or Resend:

1. Configure new provider environment variables
2. Remove Gmail environment variables  
3. System automatically uses the new provider
4. No code changes required

## Monitoring

### System Logs
Check the admin dashboard for:
- OTP delivery success rates by channel
- Welcome message delivery statistics
- Provider configuration status

### Environment Verification
```bash
# Check which email provider is active
curl http://localhost:5000/api/admin/system-status
```

## Security Notes

### Gmail App Passwords
- More secure than using your regular password
- Can be revoked independently without affecting your main account
- Limited to the specific application

### Future Provider Benefits
- **SendGrid**: Better deliverability, analytics, templates
- **Resend**: Modern API, better developer experience
- **Both**: Professional IP reputation and compliance features

## Troubleshooting

### Gmail Issues
- Ensure 2FA is enabled before creating App Password
- Check spam folder if emails not received
- Verify environment variables are set correctly

### Provider Detection
The system logs which provider is active on startup:
```
📧 Using Gmail to send OTP email
```

If you see "No email provider configured", check your environment variables.