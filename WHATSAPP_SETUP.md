# WhatsApp Business API Setup Guide

## Overview
This guide explains how to properly set up WhatsApp Business Message Templates to handle the 24-hour messaging window restriction for new user registrations.

## The 24-Hour Window Problem

WhatsApp Business API enforces a **24-hour customer service window**:
- You can only send freeform messages to users who have contacted you within the last 24 hours
- For users who haven't messaged you, you get Error 63016: "Failed to send freeform message because you are outside the allowed window"
- To message users outside this window, you must use **pre-approved Message Templates**

## Current System Behavior

Our registration system now handles this intelligently:

1. **First Attempt**: Uses approved WhatsApp Message Template (if configured)
2. **Second Attempt**: Tries regular WhatsApp message (works if user messaged recently)
3. **Third Attempt**: Falls back to SMS delivery
4. **Failure Handling**: Provides clear instructions for manual support

## Setting Up WhatsApp Message Templates

### Step 1: Create Templates in WhatsApp Business Manager

1. Go to [WhatsApp Business Manager](https://business.whatsapp.com/)
2. Navigate to Account Tools > Message Templates
3. Create a new template for OTP delivery

**Example Template:**
- **Name**: `conference_otp`
- **Category**: Authentication
- **Language**: English
- **Header**: None
- **Body**: 
  ```
  Conference AI Assistant: Your verification code is {{1}}. This code expires in {{2}} minutes.
  ```
- **Footer**: `Reply STOP to opt out`

### Step 2: Submit for Approval

- Templates must be approved by Meta/WhatsApp (typically takes 24-48 hours)
- Ensure the template follows WhatsApp's guidelines
- Once approved, you'll receive a Template SID

### Step 3: Configure in Replit

Add the approved template SID to your environment variables:
```
TWILIO_WHATSAPP_TEMPLATE_SID=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

## Testing the System

### For Users Who Haven't Messaged Before:
```bash
curl -X POST http://localhost:5000/api/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"New","lastName":"User","name":"New User","email":"new@rainventures.ai","phone":"+1234567890"}'
```

Expected behavior:
1. Attempts WhatsApp template (if configured)
2. Falls back to SMS if WhatsApp fails
3. Returns success with multi-channel instructions

### For Users in 24-Hour Window:
Users who recently messaged the WhatsApp number will receive freeform WhatsApp messages normally.

## Error Handling

The system now provides user-friendly error messages:

- **Template Available**: Seamless WhatsApp delivery
- **No Template + Recent Contact**: Regular WhatsApp message
- **No Template + No Recent Contact**: SMS fallback
- **All Methods Fail**: Clear support contact instructions

## Production Checklist

- [ ] WhatsApp Business Account verified
- [ ] Message templates created and approved
- [ ] Template SID configured in environment
- [ ] SMS fallback tested and working
- [ ] User instruction messages clear and helpful
- [ ] Support contact information accurate

## Monitoring

The system logs all delivery attempts:
- Template message success/failure
- Regular WhatsApp success/failure  
- SMS fallback usage
- Error codes for debugging

Check the admin dashboard > Activity Feed for delivery statistics.