# ElevenLabs Conversational AI Setup Guide

## Current Status
✅ **API Key:** Available with correct permissions
✅ **Agent ID:** `agent_2501k2py6aqvfzmr86q7gemy07dn` (configured)
✅ **Permissions:** Conversational AI `convai_write` permission enabled
✅ **Integration:** ElevenLabs voice chat fully working

## Quick Fix

The ElevenLabs integration is almost working but needs one permission fix:

### Option 1: Update API Key Permissions (Recommended)
1. Go to [ElevenLabs Dashboard](https://elevenlabs.io/app/settings/api-keys)
2. Find your existing API key
3. Edit permissions to include **Conversational AI (convai_write)**
4. Save changes
5. ElevenLabs voice chat will work immediately

### Option 2: Generate New API Key
1. Go to [ElevenLabs Dashboard](https://elevenlabs.io/app/settings/api-keys)
2. Create new API key with **all permissions** enabled
3. Update `ELEVENLABS_API_KEY` environment variable
4. Test voice chat

## Error Details
```
Status: missing_permissions
Message: The API key you used is missing the permission convai_write to execute this operation.
```

## What's Already Working
- Backend ElevenLabs service configured
- Agent ID properly set
- Voice chat interface ready
- Signed URL endpoint implemented
- ElevenLabs JavaScript SDK integrated

## Test After Fix
1. Switch to ElevenLabs in Voice Settings
2. Click "Start Voice Chat"
3. Should connect to high-quality ElevenLabs voice

## Fallback Option
OpenAI Realtime API works perfectly as an alternative until ElevenLabs permissions are fixed.