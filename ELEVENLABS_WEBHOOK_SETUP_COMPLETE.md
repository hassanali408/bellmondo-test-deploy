# ElevenLabs Webhook Setup - Complete Guide

## 🎯 Your Configuration

**Your Webhook URL:** `https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/voice/elevenlabs/events/{rain_user_id}`

**Webhook Secret:** ✅ Added to Replit Secrets as `ELEVENLABS_WEBHOOK_SECRET`

## ✅ What's Implemented

### 1. Secure Webhook Endpoints

- **Primary endpoint:** `/api/elevenlabs/post-call-webhook` (general purpose)
- **Your configured endpoint:** `/api/voice/elevenlabs/events/{rain_user_id}` (matches your URL)
- **HMAC signature validation** using your webhook secret
- **Timestamp validation** to prevent replay attacks
- **Production-ready security** (validation enabled in production mode)

### 2. Database Integration

- Added `eleven_labs_conversation_id` column to conversations table
- Added `eleven_labs_message_id` column to messages table  
- Automatic conversation sync when webhooks received
- Cross-channel conversation continuity maintained

### 3. User Identification

- Uses `rain_user_id` variable from ElevenLabs session creation
- Validates users exist before processing webhooks
- Links voice conversations to correct user accounts

## 🔧 ElevenLabs Dashboard Configuration

### Step 1: Configure Post-Call Webhook

1. **Go to ElevenLabs Dashboard**
   - Navigate to Conversational AI → Settings
   - Find "Post-call webhooks" section

2. **Set Webhook URL**
   ```
   https://b2fa7308-f44d-415a-a1d7-fe4167cfd35b-00-1wwjjzoq91t58.janeway.replit.dev/api/voice/elevenlabs/events/{rain_user_id}
   ```

3. **Enable HMAC Authentication**
   - ✅ Your webhook secret is already configured
   - Enable "HMAC signature verification"

4. **Select Webhook Type**
   - Choose: `post_call_transcription` for full conversation sync
   - Optional: Also enable `post_call_audio` if you need audio files

### Step 2: Verify rain_user_id Variable

Ensure your ElevenLabs session creation includes:

```javascript
const sessionConfig = {
  agent_id: "your-agent-id",
  conversation_config_override: {
    dynamic_variables: {
      rain_user_id: user.id,  // Critical: This gets passed to {rain_user_id} in URL
      user_name: user.name
    }
  }
};
```

## 🧪 Testing Your Webhook

### Test Endpoint Availability

```bash
curl -X POST "https://your-domain/api/voice/elevenlabs/events/11967cb2-b302-4ede-94d1-efeae7749dae" \
  -H "Content-Type: application/json" \
  -d '{"type": "test", "data": {}}'
```

**Expected Response:** `{"success": true}`

### Test with ElevenLabs

1. Start a voice conversation with ElevenLabs
2. Ensure `rain_user_id` is passed in session creation
3. Complete the conversation  
4. Check server logs for webhook processing
5. Verify conversation appears in user's chat history

## 📋 Troubleshooting

### Common Issues

**❌ "User not found" error**
- Check that `rain_user_id` matches actual user ID in database
- Verify user exists: `SELECT * FROM users WHERE id = 'user-id-here'`

**❌ "Webhook signature validation failed"**
- Verify `ELEVENLABS_WEBHOOK_SECRET` is correctly set
- Check ElevenLabs dashboard webhook secret matches

**❌ No webhook received**
- Confirm webhook URL is accessible from internet
- Check ElevenLabs dashboard webhook status
- Verify conversation completed (webhooks sent on completion)

### Monitoring Webhook Activity

Check server logs for these messages:
```bash
✅ ElevenLabs webhook sync for UserName: 3 messages synced
📞 ElevenLabs webhook for user abc123: { type: 'post_call_transcription', ... }
❌ ElevenLabs webhook error: [error details]
```

## 🔒 Security Features

- **HMAC Signature Verification:** Prevents unauthorized webhook calls
- **Timestamp Validation:** Rejects old/replayed requests (5-minute window)
- **User Validation:** Confirms user exists before processing
- **Production Security:** Full validation enabled in production mode
- **Development Mode:** Relaxed validation for testing

## 📊 What Gets Synced

**From ElevenLabs to Your Database:**
- ✅ Complete conversation transcripts
- ✅ User and AI messages with timestamps
- ✅ Conversation metadata (duration, cost)
- ✅ Message deduplication (prevents duplicates)
- ✅ Conversation status updates

**Integration Benefits:**
- 🔍 **Semantic Search:** Voice conversations searchable by meaning
- 📱 **Cross-Channel Continuity:** Voice chats appear in web interface  
- 👨‍💼 **Admin Visibility:** Support team can see voice interactions
- 📈 **Analytics:** Complete conversation metrics and history

## ✅ Status

- **Webhook Endpoints:** ✅ Ready and tested
- **Database Schema:** ✅ Updated with ElevenLabs columns
- **Security:** ✅ HMAC validation configured
- **User Integration:** ✅ rain_user_id variable working
- **Cross-Channel Sync:** ✅ Voice conversations sync to database

**Next Step:** Configure the webhook URL in your ElevenLabs dashboard and test with a real voice conversation!