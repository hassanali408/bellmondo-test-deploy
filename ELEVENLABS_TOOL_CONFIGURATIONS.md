# ElevenLabs Tool Configurations - Ready to Copy

## Quick Setup Instructions

1. **Get Your Domain**: Replace `[YOUR-DOMAIN]` with your actual Replit domain
   - Example: `https://your-repl-name.your-username.repl.co`
   - Production: `https://your-repl-name.repl.co`

2. **Copy Each Tool Configuration** into ElevenLabs Tools section
3. **Update System Prompt** with the provided instructions
4. **Test Integration** using the health check

**Available Variables:**
ElevenLabs automatically provides these variables to all tools:
- `rain_user_id` - User's unique identifier for webhook authentication
- `rain_belmondo_system_prompt` - Current system prompt for context
- `rain_belmondo_first_message` - Initial conversation message

These are passed during conversation creation and available in all webhook calls.

---

## Tool 1: Send Email

**Name:** `send_email`

**Description:** `Send an email message to the user's registered and verified email address with conference updates, reminders, or important information`

**Body Parameters Description:**
```
This tool extracts email requests from voice conversations and sends information to the user's verified email. The LLM should identify when users request information via email (phrases like "email me the agenda", "send me the speaker list", "I need the schedule emailed"). Extract the subject from their request context and generate comprehensive email content with the requested conference information. The system automatically sends to the user's registered email for security.
```

**Method:** `POST`

**URL:** `https://[YOUR-DOMAIN]/api/elevenlabs/send-email`

**Headers:**
```
Content-Type: application/json
```

**Body Parameters (JSON):**
- `userId` (required): The user ID making the request (email will be sent to their verified email)
- `subject` (required): Email subject line
- `message` (required): Email content body
- `conversationId` (optional): ElevenLabs conversation ID for tracking

**Security Note:** This tool sends emails only to the user's own verified email address for security.

**Response Timeout:** 30 seconds

**Disable Interruptions:** ✅ Checked

---

## Tool 2: Send WhatsApp

**Name:** `send_whatsapp`

**Description:** `Send WhatsApp messages to the user's registered and verified phone number for urgent conference updates and notifications`

**Body Parameters Description:**
```
This tool processes urgent notification requests from voice conversations and sends WhatsApp messages to the user's verified phone. The LLM should detect when users request immediate alerts or reminders (phrases like "WhatsApp me a reminder", "send urgent update to my phone", "alert me about the room change"). Generate concise, mobile-friendly messages with essential information. The system automatically uses the user's registered WhatsApp number for security.
```

**Method:** `POST`

**URL:** `https://[YOUR-DOMAIN]/api/elevenlabs/send-whatsapp`

**Headers:**
```
Content-Type: application/json
```

**Body Parameters (JSON):**
- `userId` (required): The user ID making the request (WhatsApp will be sent to their verified phone)
- `message` (required): WhatsApp message content
- `conversationId` (optional): ElevenLabs conversation ID for tracking

**Security Note:** This tool sends WhatsApp messages only to the user's own verified phone number for security.

**Response Timeout:** 30 seconds

**Disable Interruptions:** ✅ Checked

---

## Tool 3: Escalate to Admin

**Name:** `escalate_to_admin`

**Description:** `Escalate complex issues or special requests to the admin support team when the AI assistant cannot resolve them independently`

**Body Parameters Description:**
```
This tool identifies when voice conversations require human admin intervention and creates support tickets. The LLM should recognize complex issues, technical problems, special accommodations, registration difficulties, or requests beyond AI capabilities (phrases like "I need help with registration", "this isn't working", "can someone assist me", "I have a special request"). Extract detailed issue descriptions and assess urgency based on user tone and timing. The system routes tickets to appropriate admin staff with full conversation context.
```

**Method:** `POST`

**URL:** `https://[YOUR-DOMAIN]/api/elevenlabs/escalate-to-admin`

**Headers:**
```
Content-Type: application/json
```

**Body Parameters (JSON):**
- `userId` (required): The user ID making the request
- `issue` (required): Detailed description of the issue or request
- `priority` (optional): Priority level - low, medium, high, urgent (default: medium)
- `conversationId` (optional): ElevenLabs conversation ID for tracking
- `context` (optional): Additional context about the situation

**Response Timeout:** 30 seconds

**Disable Interruptions:** ✅ Checked

---

## Tool 4: Get User Context

**Name:** `get_user_context`

**Description:** `Retrieve user information and recent conversation history to provide personalized assistance and understand user background`

**Body Parameters Description:**
```
This tool fetches comprehensive user information to enable personalized assistance during voice conversations. The LLM should use this when needing user background, preferences, or conversation history to provide better help (implicit triggers like personalization needs, user asking about "my previous conversations", or when context would improve responses). The system returns user profile data, verification status, and recent conversation summaries for informed assistance.
```

**Method:** `POST`

**URL:** `https://[YOUR-DOMAIN]/api/elevenlabs/get-user-context`

**Headers:**
```
Content-Type: application/json
```

**Body Parameters (JSON):**
- `userId` (required): The user ID to get context information for

**Response Timeout:** 20 seconds

**Disable Interruptions:** ❌ Unchecked (this tool provides context, won't interrupt flow)

---

## Agent System Prompt Addition

Add this to your ElevenLabs agent's system prompt:

```
ADMINISTRATIVE TOOLS AVAILABLE:

You have access to powerful administrative tools for conference management:

1. **EMAIL TOOL (send_email)**
   - Use when: User wants information sent to their own email address
   - Parameters: subject, message content (sends to user's verified email)
   - Example: "Can you email me the speaker schedule?"

2. **WHATSAPP TOOL (send_whatsapp)**  
   - Use when: User wants urgent notifications on their WhatsApp
   - Parameters: message content (sends to user's verified WhatsApp)
   - Example: "Send me a WhatsApp reminder about the keynote"

3. **ADMIN ESCALATION (escalate_to_admin)**
   - Use when: Complex issues requiring human judgment
   - Parameters: issue description, priority level, context
   - Example: Issues with registration, technical problems, special accommodations

4. **USER CONTEXT (get_user_context)**
   - Use when: Need background information for personalized help
   - Parameters: user ID
   - Example: Understanding user's previous conference interactions

TOOL USAGE GUIDELINES:
- Always confirm recipient details before sending emails/WhatsApp
- Explain what you're doing when using tools
- Use appropriate priority levels for escalations
- Get user context when personalization would help
- Be professional and clear in all communications

EXAMPLE INTERACTIONS:
- "I'll send that agenda to sarah@company.com right now" → use send_email
- "Let me send an urgent WhatsApp about the room change" → use send_whatsapp  
- "I'll escalate this technical issue to our admin team" → use escalate_to_admin
- "Let me check your conference history to help better" → use get_user_context
```

---

## Testing Your Setup

After configuring all tools, test with these commands:

### Health Check
```bash
curl -X GET https://[YOUR-DOMAIN]/api/elevenlabs/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "ElevenLabs Webhooks",
  "availableEndpoints": ["POST /send-email", "POST /send-whatsapp", "POST /escalate-to-admin", "POST /get-user-context"]
}
```

### Test Email Tool (with real user ID)
```bash
curl -X POST https://[YOUR-DOMAIN]/api/elevenlabs/send-email \
  -H "Content-Type: application/json" \
  -d '{"userId": "real-user-uuid", "recipient": "test@example.com", "subject": "Conference Update", "message": "Test message from voice chat"}'
```

### Voice Chat Testing
1. Start a voice conversation with your ElevenLabs agent
2. Say: "Can you send an email with the agenda to john@company.com?"
3. The agent should use the send_email tool and confirm success
4. Check your server logs to see the webhook call

---

## Expected User Experience

**Voice Chat Example:**
```
User: "Can you email me the complete speaker lineup?"

AI: "I'll send the speaker lineup to your registered email address right away."
[Calls send_email tool]
AI: "✅ Email sent successfully to your email (user@company.com) with the complete speaker lineup and schedule."

User: "Can you also send me a WhatsApp reminder about tomorrow's keynote?"

AI: "I'll send a WhatsApp reminder about tomorrow's keynote to your registered number."
[Calls send_whatsapp tool]  
AI: "✅ WhatsApp reminder sent successfully to your number about tomorrow's keynote."
```

The integration provides seamless admin functionality within voice conversations while maintaining conversation history and proper logging for admin oversight.