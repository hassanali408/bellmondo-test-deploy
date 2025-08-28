# ElevenLabs Webhook Endpoint Description

## Endpoint Configuration

**URL:** `https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/voice/elevenlabs/events/conversation_ended`

**Method:** POST

**Content-Type:** application/json

## Description

This webhook endpoint handles ElevenLabs conversation events for automatic synchronization with our conference AI assistant system. When a voice conversation ends, ElevenLabs will call this endpoint to trigger conversation history import and enable cross-channel continuity.

## Purpose

- **Automatic Sync:** Imports conversation transcripts to our database when voice calls end
- **Cross-Channel Continuity:** Enables users to continue conversations across web chat, voice, and WhatsApp
- **User Context Preservation:** Maintains conversation history for admin tools and future interactions
- **Conference Support:** Integrates voice interactions with conference agenda and attendee management

## Expected Payload

The endpoint expects ElevenLabs to send conversation events with the following structure:

```json
{
  "event": "conversation_ended",
  "conversationId": "conv_abc123...",
  "status": "completed",
  "variables": {
    "rain_user_id": "5d05acc4-5adc-4c24-bc28-4a7f5d99b3f8"
  }
}
```

## Key Variables

- **rain_user_id:** Critical variable that identifies the conference attendee for proper data association
- **conversationId:** ElevenLabs conversation ID for fetching transcript history
- **event:** Should be "conversation_ended" or "conversation_completed"

## Response Format

Returns JSON response indicating sync status:

```json
{
  "success": true,
  "synced": true,
  "messagesSynced": 15,
  "conversationId": "local_conv_456"
}
```

## Error Handling

- Gracefully handles missing user IDs without failing the webhook
- Logs detailed payload information for debugging
- Returns success even on sync failures to prevent webhook retries
- Validates user existence before attempting database operations

## Integration Notes

This endpoint is part of a comprehensive multi-channel AI assistant system that supports:
- Web-based text and voice chat
- WhatsApp messaging
- Phone call integration via Twilio
- Real-time conversation synchronization
- Conference agenda integration
- Admin escalation workflows

The webhook ensures seamless experience continuity regardless of which communication channel users prefer for interacting with the conference AI assistant.