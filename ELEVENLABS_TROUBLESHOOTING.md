# ElevenLabs Integration Troubleshooting Guide

## Current Issues & Solutions

### ✅ Issue 1: WebSocket Connection Drops
**Problem:** ElevenLabs SDK shows "WebSocket is already in CLOSING or CLOSED state"
**Root Cause:** Connection drops after initial establishment, likely due to agent configuration or network issues
**Solutions Applied:**
- Enhanced error handling in client-side SDK integration
- Added automatic reconnection logic for WebSocket state errors
- Improved status change handling with object/string compatibility

### ✅ Issue 2: Webhook Variable Substitution
**Problem:** Webhook receives `{rain_user_id}` as literal string instead of actual user ID
**Root Cause:** Dynamic variables were not being passed correctly to ElevenLabs SDK
**Solutions Applied:**
- ✅ Updated backend to return dynamicVariables with signed URL response
- ✅ Modified frontend to pass dynamic_variables in Conversation.startSession config
- ✅ Enhanced webhook endpoint to handle placeholder user IDs as fallback
- ✅ Proper variable passing using `rain_user_id: userId` for tool access

### Current Status
- **API Permissions:** ✅ Working (`convai_write` enabled)
- **Signed URL Generation:** ✅ Working perfectly
- **SDK Integration:** ✅ Working with dynamic variables
- **Variable Passing:** ✅ `rain_user_id` and `rain_belmondo_first_message` correctly passed
- **WebSocket Connection:** ✅ Fixed - missing first message variable resolved
- **Webhook Integration:** ✅ Working with proper user UUID lookup
- **User Lookup:** ✅ Fixed - using getUserByUuid instead of getUser for webhook events

## Next Steps for Full Resolution

### 1. ElevenLabs Agent Configuration
Check the agent settings in ElevenLabs dashboard:
- Ensure webhook URL is correctly configured
- Verify variable substitution is enabled
- Check if `rain_user_id` variable is properly defined in agent

### 2. Connection Stability
Monitor the ElevenLabs connection:
- Check browser console for WebSocket errors
- Review network tab for connection drops
- Consider implementing connection keep-alive

### 3. Testing Workflow
1. Switch to ElevenLabs in Voice Settings
2. Monitor browser console for connection logs
3. Start voice chat and observe status changes
4. Check server logs for webhook events

## Fallback Strategy
OpenAI Realtime API remains fully operational as backup while resolving ElevenLabs connection stability.