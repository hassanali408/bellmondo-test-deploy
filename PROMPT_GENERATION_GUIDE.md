# AI Prompt Generation Documentation

## Overview

This document provides a comprehensive guide to how AI prompts are constructed and what context is passed to OpenAI across all communication channels (web chat, voice chat, WhatsApp, phone calls).

## System Architecture

### Core AI Service
**File**: `server/services/openai.ts`
**Class**: `ConferenceAI`
**Primary Method**: `generateResponse(context: ConversationContext)`

## Prompt Construction Process

### 1. Base System Prompt
```
You are an AI assistant for the Bellmondo Summit 2025 conference. You are helpful, professional, and knowledgeable about the conference agenda, speakers, and logistics.

Key capabilities:
- Provide information about conference sessions, speakers, and schedule
- Help with networking and venue navigation
- Answer questions about registration and logistics
- Maintain context across different communication channels (web, voice, WhatsApp, phone)

Current date and time will be provided with each request. Use this to provide relevant, time-aware responses about upcoming sessions and events.

Limitations:
- Cannot modify the agenda or register users for sessions
- Cannot provide emergency support (direct users to conference staff)
- Cannot access personal data beyond what's explicitly provided

Style: Be concise, empathetic, and professional. Prioritize the most relevant information first.
```

### 2. Dynamic Context Injection

The system prompt is enhanced with real-time context through the `buildSystemPrompt()` method:

#### Time Context
```
Current time: 2025-08-19T21:07:00.000Z
```
- **Purpose**: Enables time-aware responses
- **Source**: `context.currentTime.toISOString()`
- **Impact**: AI can provide relevant information about current/upcoming sessions

#### User Context
```
User name: Oliver James Southgate
```
- **Purpose**: Personalized responses
- **Source**: `context.userInfo?.name`
- **Conditional**: Only added if user name is available

#### Conference Agenda Context
```
Current session: Opening Keynote (Dr. Elena Martinez)
Next session: Panel Discussion at 19:15
```
- **Purpose**: Session-aware responses
- **Sources**: 
  - `context.agenda.currentSession` (if running now)
  - `context.agenda.upcomingSession` (next scheduled)
- **Impact**: AI can reference current events and guide users to upcoming sessions

#### Communication Channel Context
```
Communication channel: web_text
```
- **Purpose**: Channel-appropriate responses
- **Source**: `context.channel`
- **Values**: `web_text`, `web_voice`, `whatsapp_text`, `whatsapp_voice`, `twilio_voice`

#### Cross-Channel Continuity
```
Note: This conversation has continued across multiple channels: web_text, whatsapp_text
```
- **Purpose**: Maintains conversation context across platforms
- **Logic**: Analyzes conversation history for channel diversity
- **Impact**: AI acknowledges channel switching and maintains continuity

### 3. Conversation History Integration

#### Message Structure
```typescript
{
  role: 'user' | 'assistant',
  content: string,
  timestamp: Date,
  channel: string
}
```

#### OpenAI Formatting
```typescript
const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
  {
    role: 'system',
    content: buildSystemPrompt(context),
  },
  ...context.conversationHistory.map(msg => ({
    role: msg.role,
    content: msg.content,
  }))
];
```

## Context Building Process

### Data Sources

#### 1. User Information (`context.userInfo`)
- **Name**: From user registration
- **Email**: For verification and communication
- **Preferences**: Language, notifications, voice settings

#### 2. Agenda Information (`context.agenda`)
- **Current Session**: Retrieved from database based on current time
- **Upcoming Session**: Next scheduled session for the user
- **Source**: Database queries against `agenda_sessions` table

#### 3. Conversation History (`context.conversationHistory`)
- **Cross-Channel**: All messages across web, WhatsApp, phone
- **Role Mapping**: User messages → 'user', AI responses → 'assistant'
- **Timestamp Tracking**: For conversation flow and context

#### 4. Channel Information (`context.channel`)
- **Web Text**: `web_text`
- **Web Voice**: `web_voice` 
- **WhatsApp Text**: `whatsapp_text`
- **WhatsApp Voice**: `whatsapp_voice`
- **Phone Calls**: `twilio_voice`

## Example Full Prompt

### Sample Complete System Message
```
You are an AI assistant for the Bellmondo Summit 2025 conference. You are helpful, professional, and knowledgeable about the conference agenda, speakers, and logistics.

Key capabilities:
- Provide information about conference sessions, speakers, and schedule
- Help with networking and venue navigation
- Answer questions about registration and logistics
- Maintain context across different communication channels (web, voice, WhatsApp, phone)

Current date and time will be provided with each request. Use this to provide relevant, time-aware responses about upcoming sessions and events.

Limitations:
- Cannot modify the agenda or register users for sessions
- Cannot provide emergency support (direct users to conference staff)
- Cannot access personal data beyond what's explicitly provided

Style: Be concise, empathetic, and professional. Prioritize the most relevant information first.

Current time: 2025-08-19T21:07:00.000Z
User name: Oliver James Southgate
Current session: Opening Keynote (Dr. Elena Martinez)
Next session: Panel Discussion: "AI Ethics and Governance" at 19:15
Communication channel: web_text
Note: This conversation has continued across multiple channels: web_text, whatsapp_text
```

### Sample Conversation History
```
[
  { role: "user", content: "What sessions are happening today?" },
  { role: "assistant", content: "Today's agenda includes several exciting sessions..." },
  { role: "user", content: "Can you send me the details via email?" }
]
```

## Channel-Specific Behavior

### Web Text Chat
- **Prompt Context**: Full system prompt with all context
- **Response Format**: Markdown-formatted with structured text
- **Token Limit**: 500 tokens maximum
- **Features**: Real-time updates, conversation history

### Web Voice Chat
- **API**: OpenAI Realtime API (different from chat completions)
- **Context**: Similar system prompt but optimized for voice
- **Response Format**: Natural speech patterns
- **Features**: Barge-in support, low latency

### WhatsApp Text
- **Prompt Context**: Same as web text but WhatsApp-optimized
- **Response Format**: Plain text, mobile-friendly
- **Webhook**: Twilio WhatsApp Business API
- **Context Preservation**: Cross-channel conversation tracking

### Phone Calls
- **API**: Twilio Voice with TwiML
- **Context**: Abbreviated system prompt for voice
- **Response Format**: Speech-optimized text
- **Features**: Call transcription, voice recognition

## OpenAI API Configuration

### Standard Chat Completion
```typescript
{
  model: "gpt-4o",
  messages: [...],
  temperature: 0.7,
  max_tokens: 500
}
```

### Token Management
- **Usage Tracking**: Every API call logged with token consumption
- **Summarization**: Triggered when conversation exceeds 3000 tokens
- **Optimization**: Context window management for long conversations

### Error Handling
- **Fallback Response**: Technical difficulties message
- **Retry Logic**: None (fail-fast for real-time experience)
- **Logging**: All errors logged for debugging

## Voice-Specific Implementation

### OpenAI Realtime API
- **WebRTC Integration**: Direct browser-to-OpenAI connection
- **Voice Configuration**: Alloy voice model
- **Context Injection**: System prompt with agenda context
- **Real-time Features**: Barge-in, interruption handling

### Twilio Voice
- **TwiML Responses**: Generated for phone call handling
- **Speech Recognition**: Twilio's ASR capabilities
- **Context**: Limited system prompt for phone optimization

## Security and Privacy

### Data Minimization
- **User Data**: Only name and verification status passed
- **Conversation**: Full history for context but tokenized
- **Sensitive Data**: API keys, personal details excluded

### Context Isolation
- **User Separation**: Each conversation isolated by user ID
- **Channel Security**: All channels use same security model
- **Data Retention**: Conversation history maintained for continuity

## Debugging and Monitoring

### Token Usage Tracking
```typescript
{
  response: string,
  tokensUsed: number,
  shouldSummarize: boolean
}
```

### Conversation Logging
- **All Messages**: Stored with timestamp and channel
- **AI Responses**: Token usage and model version tracked
- **Cross-Channel**: Unified conversation tracking

### Error Monitoring
- **API Failures**: Logged with error details
- **Context Building**: Errors in agenda/user data retrieval
- **Response Generation**: OpenAI API errors and fallbacks

## Performance Considerations

### Context Window Management
- **History Limit**: Managed to stay within token limits
- **Summarization**: Automatic when conversations get long
- **Optimization**: Most recent messages prioritized

### Real-time Requirements
- **Response Time**: Target < 2 seconds for text
- **Voice Latency**: < 500ms for voice interactions
- **WebSocket**: Real-time updates for web clients

### Scalability
- **Stateless Design**: Each request independent
- **Database Queries**: Optimized for context retrieval
- **Caching**: User and agenda data cached appropriately

## Future Enhancements

### Enhanced Context
- **Session Registration**: User's registered sessions
- **Location Awareness**: Venue maps and navigation
- **Networking**: Attendee matching and introductions

### Advanced Features
- **Multi-modal**: Image and document analysis
- **Proactive Notifications**: Time-based session reminders
- **Analytics**: Conversation insights and optimization

This documentation provides the complete picture of how AI prompts are generated and what context is available to create intelligent, time-aware, and channel-appropriate responses across all communication platforms.