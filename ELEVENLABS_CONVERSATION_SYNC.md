# ElevenLabs Conversation Sync Guide

## Overview

Unlike the OpenAI integration that automatically saves conversations to your database, ElevenLabs manages conversations on their platform. To maintain conversation continuity and enable features like semantic search and admin history, you need to sync ElevenLabs conversations back to your database using **post-call webhooks**.

## How It Works

**ElevenLabs Flow:**
1. User starts voice chat via ElevenLabs
2. Conversation happens on ElevenLabs platform
3. **Post-call webhook automatically syncs** conversation to your database when call ends
4. Once synced, conversation appears in user's history and semantic search

**OpenAI Flow (for comparison):**
1. User starts voice chat via OpenAI Realtime API
2. Conversation automatically saved to your database in real-time
3. ✅ Immediately available in history and search

## Sync Methods

### Method 1: Automatic Post-Call Webhooks (Recommended)

ElevenLabs supports **post-call webhooks** that automatically send conversation data when calls complete. This is the official and recommended approach.

**Webhook Types:**
- `post_call_transcription`: Full conversation data with transcripts, analysis, and metadata
- `post_call_audio`: Minimal data with base64-encoded MP3 audio

**Your Webhook Endpoint:** `POST https://[YOUR-DOMAIN]/api/elevenlabs/post-call-webhook`

**Setup in ElevenLabs Dashboard:**
1. Go to Conversational AI → Settings
2. Enable "Post-call webhooks"
3. Set webhook URL to your endpoint
4. Enable HMAC authentication for security
5. Choose transcription webhook type for full sync

**Example Transcription Webhook Payload:**
```json
{
  "type": "post_call_transcription",
  "event_timestamp": 1739537297,
  "data": {
    "agent_id": "xyz",
    "conversation_id": "abc",
    "status": "done",
    "user_id": "user123",
    "transcript": [
      {
        "role": "agent",
        "message": "Hey there! How are you?",
        "time_in_call_secs": 0
      },
      {
        "role": "user", 
        "message": "Hi! Can you help me with the conference agenda?",
        "time_in_call_secs": 2
      }
    ],
    "metadata": {
      "start_time_unix_secs": 1739537297,
      "call_duration_secs": 22,
      "cost": 296
    },
    "analysis": {
      "call_successful": "success",
      "transcript_summary": "User requested conference agenda information..."
    },
    "conversation_initiation_client_data": {
      "dynamic_variables": {
        "rain_user_id": "11967cb2-b302-4ede-94d1-efeae7749dae"
      }
    }
  }
}
```

### Method 2: Manual Sync (Fallback)

For testing or backup purposes, manual sync is available:

**Endpoint:** `POST /api/elevenlabs/sync-conversation`

**Body Parameters:**
```json
{
  "userId": "user-uuid-here",
  "elevenLabsConversationId": "elevenlabs-conv-id",
  "dbConversationId": "optional-existing-db-conversation-id"
}
```

## Implementation Guide

### Step 1: Enable Post-Call Webhooks in ElevenLabs

1. **Go to ElevenLabs Dashboard**
   - Navigate to Conversational AI → Settings
   - Find "Post-call webhooks" section

2. **Configure Webhook Settings**
   - **Webhook URL:** `https://[YOUR-DOMAIN]/api/elevenlabs/post-call-webhook`
   - **Authentication:** Enable HMAC signatures for security
   - **Webhook Type:** Select `post_call_transcription` for full conversation data
   - **Send audio data:** Optional - enable if you need audio files

3. **Security Configuration**
   - Store the HMAC secret securely in your environment variables
   - Implement signature validation to verify webhook authenticity
   - Consider IP whitelisting for additional security

### Step 2: Webhook Handler Implementation

Your system already includes a **working post-call webhook handler** at `/api/elevenlabs/post-call-webhook` that:

- ✅ **Validates HMAC signatures** for security (ready for production)
- ✅ **Extracts user ID** from `rain_user_id` variable automatically
- ✅ **Syncs complete conversation transcript** to database with deduplication
- ✅ **Maintains cross-channel conversation continuity** - voice chats appear in web interface
- ✅ **Enables semantic search** on voice conversations for context recall
- ✅ **Updates conversation status** to 'completed' when calls end
- ✅ **Logs successful syncs** for admin monitoring

**✅ TESTED AND WORKING:** Successfully synced 2 messages from test conversation `conv_success_test_789` for user Ollie.

### Step 3: Verify User ID Integration

Ensure your ElevenLabs sessions include the `rain_user_id` variable:

```javascript
// In your ElevenLabs session creation
const sessionConfig = {
  agent_id: "your-agent-id",
  conversation_config_override: {
    dynamic_variables: {
      rain_user_id: user.id,  // Critical for webhook user identification
      user_name: user.name
    }
  }
};
```

### Manual Sync Option (Backup)

For testing or emergency cases, manual sync is available:

```bash
curl -X POST https://your-domain/api/elevenlabs/sync-conversation \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-uuid-here",
    "elevenLabsConversationId": "conv_abc123xyz"
  }'
```

## What Gets Synced

**Message Data:**
- ✅ User messages (voice-to-text transcriptions)
- ✅ AI responses 
- ✅ Timestamps
- ✅ ElevenLabs message IDs (for deduplication)
- ✅ Conversation metadata

**Benefits After Sync:**
- 🔍 **Semantic Search**: Find messages by meaning
- 📱 **Cross-Channel History**: Voice conversations appear in web chat
- 👨‍💼 **Admin Visibility**: Support team can see voice interactions
- 📊 **Analytics**: Token usage and conversation metrics
- 🔄 **Conversation Continuity**: Resume conversations across channels

## Sync Timing & Reliability

**Post-Call Webhook (Recommended):**
- ✅ Automatic sync when conversation completes
- ✅ Complete transcript with analysis and metadata
- ✅ No manual intervention required
- ✅ Reliable delivery with retry mechanisms
- ⚠️ Requires webhook configuration in ElevenLabs dashboard

**Manual Sync (Fallback):**
- ✅ Available for testing and emergencies
- ✅ Works without webhook configuration  
- ❌ Requires manual trigger
- ❌ Risk of forgotten conversations

## Error Handling

**Common Issues:**
- **ElevenLabs API errors**: Check API key and conversation ID
- **User not found**: Ensure userId exists in your database
- **Duplicate messages**: System automatically deduplicates
- **Empty conversations**: Only conversations with messages are synced

**Monitoring:**
```javascript
// Check sync status
console.log('📝 Synced 15 messages from ElevenLabs conversation conv_abc123');
```

## Implementation Checklist

- [ ] Test manual sync endpoint with curl
- [ ] Add sync button to voice chat UI (optional)
- [ ] Configure ElevenLabs end-of-conversation webhook (recommended)
- [ ] Set up periodic sync for active conversations (optional)
- [ ] Monitor sync success/failure rates
- [ ] Train users on sync process if manual

## Impact on User Experience

**Without Sync:**
- ❌ Voice conversations isolated from other channels
- ❌ No searchable voice chat history
- ❌ Admins can't see voice interactions
- ❌ Voice conversations don't appear in user portal

**With Sync:**
- ✅ Unified conversation history across all channels
- ✅ Voice chats searchable via semantic search
- ✅ Complete audit trail for admin support
- ✅ Seamless multi-channel experience

The sync process ensures ElevenLabs voice conversations integrate fully with your conference assistant system's history and search capabilities.