# ElevenLabs Webhook Tools Setup Guide

This guide explains how to configure ElevenLabs webhook tools to enable admin functions (send email, send WhatsApp, escalate to admin) during voice conversations.

## Overview

ElevenLabs manages the voice conversation through their platform, but when users need to trigger admin functions, ElevenLabs will call back to your server via webhooks. This maintains the seamless voice experience while enabling powerful backend functionality.

## Available Webhook Tools

### 1. Send Email Tool
**Endpoint:** `POST /api/elevenlabs/send-email`

**Configuration in ElevenLabs:**
```json
{
  "name": "send_email",
  "description": "Send an email message to a conference attendee or staff member",
  "method": "POST",
  "url": "https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/elevenlabs/send-email",
  "headers": {
    "Content-Type": "application/json"
  },
  "body_parameters": {
    "userId": "The ID of the user making the request",
    "subject": "Email subject line",
    "message": "Email content/body",
    "conversationId": "ElevenLabs conversation ID (optional)"
  }
}
```

### 2. Send WhatsApp Tool
**Endpoint:** `POST /api/elevenlabs/send-whatsapp`

**Configuration in ElevenLabs:**
```json
{
  "name": "send_whatsapp",
  "description": "Send a WhatsApp message to a conference attendee",
  "method": "POST", 
  "url": "https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/elevenlabs/send-whatsapp",
  "headers": {
    "Content-Type": "application/json"
  },
  "body_parameters": {
    "userId": "The ID of the user making the request",
    "message": "WhatsApp message content",
    "conversationId": "ElevenLabs conversation ID (optional)"
  }
}
```

### 3. Escalate to Admin Tool
**Endpoint:** `POST /api/elevenlabs/escalate-to-admin`

**Configuration in ElevenLabs:**
```json
{
  "name": "escalate_to_admin",
  "description": "Escalate a user issue to admin support team",
  "method": "POST",
  "url": "https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/elevenlabs/escalate-to-admin", 
  "headers": {
    "Content-Type": "application/json"
  },
  "body_parameters": {
    "userId": "The ID of the user making the request",
    "issue": "Description of the issue or request",
    "priority": "Priority level: low, medium, high, urgent (default: medium)",
    "conversationId": "ElevenLabs conversation ID (optional)",
    "context": "Additional context about the issue (optional)"
  }
}
```

### 4. Get User Context Tool
**Endpoint:** `POST /api/elevenlabs/get-user-context`

**Configuration in ElevenLabs:**
```json
{
  "name": "get_user_context",
  "description": "Get user information and recent conversation history for context",
  "method": "POST",
  "url": "https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/elevenlabs/get-user-context",
  "headers": {
    "Content-Type": "application/json"
  },
  "body_parameters": {
    "userId": "The ID of the user to get context for"
  }
}
```

## Setup Instructions

### Step 1: Use the Correct Webhook URLs
**Current Replit Domain:** `https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev`

**Conversation Events Webhook:** `https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/voice/elevenlabs/events/conversation_ended`
- Production: `https://your-repl-name.repl.co` or your custom domain

### Step 2: Configure ElevenLabs Tools
1. Log into your ElevenLabs dashboard
2. Navigate to Tools section
3. Click "Add webhook tool" for each tool above
4. Copy the JSON configuration, replacing `[YOUR-REPLIT-DOMAIN]` with your actual domain
5. Set the response timeout to 30 seconds (default: 20)
6. Enable "Disable interruptions" for smooth tool execution

### Step 3: Configure Agent Prompts
Add these instructions to your ElevenLabs agent's system prompt:

```
You are a conference AI assistant with access to administrative tools. You can:

1. **Send emails** using send_email when users need information sent to specific people
2. **Send WhatsApp messages** using send_whatsapp for urgent notifications 
3. **Escalate to human admin** using escalate_to_admin for complex issues
4. **Get user context** using get_user_context to understand user history

Guidelines:
- Always confirm the recipient before sending emails or WhatsApp
- Use escalate_to_admin for issues requiring human judgment
- Get user context when needed for personalized assistance
- Explain what you're doing when using tools
```

### Step 4: Test the Integration
Use the health check endpoint to verify connectivity:
```bash
curl -X GET https://[YOUR-REPLIT-DOMAIN]/api/elevenlabs/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "ElevenLabs Webhooks", 
  "timestamp": "2025-08-22T...",
  "availableEndpoints": [
    "POST /send-email",
    "POST /send-whatsapp",
    "POST /escalate-to-admin", 
    "POST /get-user-context"
  ]
}
```

## Tool Behavior Examples

### Email Tool Usage
```
User: "Can you send the agenda to john@company.com?"
AI: "I'll send the conference agenda to john@company.com right now."
[Calls send_email tool]
AI: "✅ Email sent successfully to john@company.com with the complete conference agenda."
```

### WhatsApp Tool Usage  
```
User: "Send an urgent message to +1234567890 about the room change"
AI: "I'll send an urgent WhatsApp message about the room change."
[Calls send_whatsapp tool] 
AI: "✅ WhatsApp message sent successfully to +1234567890 about the room change."
```

### Admin Escalation Usage
```
User: "I'm having trouble with my registration and need help"
AI: "Let me escalate this registration issue to our admin team for personal assistance."
[Calls escalate_to_admin tool]
AI: "🎫 I've forwarded your registration issue to our admin team. You'll receive a response via email and WhatsApp within a few hours."
```

## Security Considerations

1. **No Authentication Required**: Webhook endpoints don't require authentication since they're called by ElevenLabs
2. **User Validation**: All endpoints validate the userId exists in your system
3. **Input Sanitization**: Email/phone validation prevents malicious input
4. **Logging**: All tool usage is logged for admin monitoring
5. **Rate Limiting**: Consider adding rate limiting in production

## Troubleshooting

### Common Issues:
1. **404 Errors**: Check your Replit domain URL is correct
2. **User Not Found**: Ensure userId matches a real user in your system  
3. **Email/WhatsApp Failures**: Verify your email and Twilio configurations
4. **Timeout Errors**: Increase response timeout in ElevenLabs to 30+ seconds

### Debug Mode:
Check the server logs in your Replit console to see detailed webhook request/response information.

## Integration Benefits

✅ **Seamless Voice Experience**: Users stay in voice chat while triggering backend actions
✅ **Admin Tool Access**: Full email, WhatsApp, and escalation capabilities in voice 
✅ **Cross-Channel Continuity**: Actions in voice appear in web chat history
✅ **Comprehensive Logging**: All tool usage tracked for admin oversight
✅ **Error Handling**: Graceful fallbacks and user-friendly error messages