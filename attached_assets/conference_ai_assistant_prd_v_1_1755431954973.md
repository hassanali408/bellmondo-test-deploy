# Conference AI Assistant System — Combined PRD v1.4

## Executive Summary
A real‑time, multi‑channel AI assistant for conferences that supports barge‑in, streaming audio, and seamless context carryover across web chat, web voice, WhatsApp, and phone (Twilio). The system pre‑authorizes registrants via allow‑lists (email domains, exact emails, phone numbers), issues each approved guest a unique portal URL (`/u/{uuid}`), and logs everything for observability and debugging. A Token Manager dynamically optimizes how much cross‑channel history is sent to the LLM per request. A unified **Testing UI** enables validation of each channel (web, voice, WhatsApp, phone) in isolation and together.

---

## 1) Core Goals
- Natural, **interruptible conversations** across channels (Realtime API).
- **Cross‑channel continuity** (merge histories from web, voice, WhatsApp, phone).
- **Token Manager** to maximize usable context with summarization fallback.
- **Strict pre‑approval** of attendees (allow‑lists for email/phone).
- **Unique user portals** for personalized experience.
- **Comprehensive logging** and observability.
- **Dedicated Testing UI** to validate Twilio voice, WhatsApp, web chat, and web voice.

---

## 2) System Architecture
```
┌────────────────────────────── Config (JSON/YAML) ──────────────────────────────┐
│ agenda.json • prompts.json • messages.json • allowlist.json • settings.json    │
└────────────────────────────────┬───────────────────────────────────────────────┘
                                 │
                           ┌─────▼──────────────┐
                           │ API Gateway        │
                           │ Express • Auth     │
                           └───┬─────────────┬──┘
                               │             │
        ┌───────────────────────▼───┐     ┌──▼────────────────────┐
        │ Realtime (WebRTC)         │     │ REST/WebSocket Chat   │
        │ OpenAI Realtime sessions  │     │                       │
        └───────────┬───────────────┘     └───────────┬───────────┘
                    │                               │
         ┌──────────▼─────────┐             ┌───────▼───────┐
         │ Telephony (Twilio) │             │ WhatsApp (API) │
         │ Voice + MediaStream │            │ Messages + Notes│
         └──────────┬─────────┘             └─────────┬─────┘
                    │                               │
               ┌────▼────┐                     ┌─────▼─────┐
               │  TTS    │                     │  Email    │
               │ Eleven  │                     │ SendGrid  │
               └────┬────┘                     └─────┬─────┘
                    │                               │
            ┌───────▼─────────────────────┐  ┌───────▼──────────────┐
            │  AI Orchestrator           │  │ Scheduler/Jobs        │
            │  TokenManager • ContextMux │  │ Daily, reminders, fdbk│
            └───────────┬────────────────┘  └───────────┬───────────┘
                        │                               │
                ┌───────▼────────────────────────────────▼───────┐
                │ Data Layer (PostgreSQL + Redis)                 │
                │ users • allowlists • conversations • messages   │
                │ transcripts • events • logs • feedback • tokens │
                └─────────────────────────────────────────────────┘

                        ┌─────────────────────────┐
                        │ Testing UI              │
                        │ Channel harness for     │
                        │ web, voice, WhatsApp,   │
                        │ Twilio validation       │
                        └─────────────────────────┘
```

---

## 3) Registration & Authorization
- Allow‑lists for exact emails, email domains, and phone numbers (E.164 or prefixes).
- Registration flow:
  1. User submits email/phone.
  2. System validates against allow‑list.
  3. If matched → provisional user created.
  4. Magic link `/u/{uuid}` issued. Admin can rotate/revoke.
  5. Unauthorized attempts denied + logged.
- Admin UI to manage allow‑lists.

---

## 4) User Portal
- Accessible at `/u/{uuid}`.
- Features: agenda, chat interface (text + voice), transcripts, preferences.
- Security: UUID link only at launch (OTP planned later).
- Data privacy: user partitioning, export/delete my data.

---

## 5) Cross‑Channel Continuity
- All messages stored with channel, timestamp, metadata.
- **ContextMux** merges last N messages across all channels + rolling summaries.
- **Rules**:
  - Always keep last 3 user↔assistant pairs.
  - Prefer recency, preserve unresolved threads.
  - Insert cross‑channel summary if overflow.

---

## 6) Token Manager
- Calculates token budget.
- Packs as much raw history as possible.
- If overflow → adds precomputed summary blocks.
- Outputs token usage and truncation metadata.
- Token telemetry stored per turn.

---

## 7) Time & Agenda Context
- Inject **current UTC datetime** each request.
- Resolve relative terms (“today”, “now”) against UTC.
- Include agenda slice for current day + next event.

---

## 8) Database Schema (Key Tables)
```sql
users (id, uuid, name, email, phone, preferences, created_at)
allowlist_emails (id, email)
allowlist_phones (id, phone)
conversations (id, user_id, channel, started_at, ended_at)
messages (id, conversation_id, direction, content, channel, timestamp, token_usage)
conversation_summaries (id, conversation_id, summary_text, created_at)
scheduled_messages (id, user_id, type, content, scheduled_at, status)
agenda_days (id, date, theme)
agenda_sessions (id, day_id, title, speaker, start_time, end_time, location, capacity, registration_required)
feedback (id, user_id, session_id, question_id, response, created_at)
prompts (id, type, content)
system_logs (id, level, message, trace_id, created_at)
token_usage (id, conversation_id, turn_id, used_tokens, max_tokens, truncation_applied, created_at)
```

---

## 9) APIs & Example Payloads
### 9.1 WhatsApp Text
**Inbound:**
```json
{
  "id": "wamid.HBgMNT...",
  "from": "+44123456789",
  "to": "+44111111111",
  "timestamp": "1678901234",
  "type": "text",
  "text": { "body": "What’s on today?" }
}
```
**Outbound:**
```json
{
  "messaging_product": "whatsapp",
  "to": "+44123456789",
  "type": "text",
  "text": { "body": "Today's first session is 'AI & Innovation' at 9am." }
}
```

### 9.2 WhatsApp Voice Note
**Inbound (media):**
```json
{
  "id": "wamid.HBgMNT...",
  "from": "+44123456789",
  "type": "audio",
  "audio": { "id": "ABGGFLA", "mime_type": "audio/ogg", "voice": true }
}
```
**Processing:**
- Download via Graph API.
- Chunk if >60s.
- STT returns transcript JSON:
```json
{ "text": "I really enjoyed the keynote, can I get the slides?", "confidence": 0.92 }
```
**Outbound reply (text):**
```json
{
  "messaging_product": "whatsapp",
  "to": "+44123456789",
  "type": "text",
  "text": { "body": "Thanks for your feedback! Slides will be shared after the session." }
}
```

### 9.3 Twilio Voice Call
**Inbound Media Event:**
```json
{
  "event": "media",
  "streamSid": "MZxxxx",
  "media": { "payload": "base64PCM==" }
}
```
**Outbound Assistant Response:**
```json
{
  "event": "media",
  "streamSid": "MZxxxx",
  "media": { "payload": "base64SynthesizedAudio==" }
}
```

### 9.4 Web Chat
**Inbound:**
```json
{
  "userId": "user123",
  "channel": "web",
  "content": "Show me tomorrow’s sessions",
  "timestamp": "2025-09-15T10:05:00Z"
}
```
**Outbound:**
```json
{
  "assistantId": "asst001",
  "content": "Tomorrow features Dr. Jane Doe at 9am on Generative AI.",
  "timestamp": "2025-09-15T10:05:01Z"
}
```

### 9.5 Web Voice (Realtime)
**Session Create:**
```json
POST /api/realtime/session
{
  "userId": "user123",
  "channel": "web_voice"
}
```
**Response:**
```json
{
  "sessionId": "sess001",
  "sdp": "v=0..."
}
```

---

## 10) Admin Dashboard
- Manage allow‑lists.
- Approve/deny registrations.
- Rotate/revoke portal links.
- Live logs of conversations, tokens, latencies.
- Unified conversation explorer (all channels).
- Replay harness.
- **Testing UI** integration (launch tests directly from dashboard).

---

## 11) Observability
- Structured logs with trace IDs.
- Metrics: latency, tokens, error codes.
- Redaction of PII.
- Replay harness for debugging.
- Testing UI logs results per channel.

---

## 12) Security & Privacy
- JWTs per portal session.
- Admin RBAC + audit logs.
- GDPR: DSAR export, delete.
- Magic link only at launch, OTP later.

---

## 13) Channel Notes
- **Web chat**: WebSocket streaming, barge‑in.
- **Web voice**: WebRTC → OpenAI Realtime.
- **Phone**: Twilio Media Streams → Realtime.
- **WhatsApp**:
  - Text conversations.
  - **Voice notes supported**: media download, transcribe, include transcript in context. Accept any length; system handles chunking. User warned if long processing.
  - Replies are **text‑only** at launch.

---

## 14) Prompting
- Include UTC datetime, conference info, user info, cross‑channel summary.
- Style: concise, empathetic, professional.
- Limitations: cannot change agenda, register for sold‑out sessions, or provide emergency support.

---

## 15) Implementation Phases
- **Phase A**: Realtime web (chat + voice) + TokenManager + ContextMux.
- **Phase B**: Twilio + WhatsApp (text + audio notes).
- **Phase C**: Admin (allow‑lists, logs, portals).
- **Phase D**: Observability, replay harness, QA + Testing UI.

---

## 16) Testing
- **Testing UI**: unified harness to test all channels (web chat, web voice, Twilio voice, WhatsApp text/audio).
  - Interactive forms to send sample messages/voice.
  - Real‑time logs of input/output.
  - Latency and token usage overlay.
- Realtime E2E: barge‑in, latency.
- Cross‑channel continuity: WhatsApp → phone → web.
- Token budget: overflow tests.
- Allow‑list: edge cases.
- Feedback loop: reminders + collection.

---

## 17) Success Metrics
- Realtime latency: partials <400ms, final <1.5s.
- Continuity correctness >98%.
- Allowed registration success >95%.
- Uptime >99.9%.
- Testing UI covers all channels with reproducible runs.

---

## 18) Decisions Applied
- WhatsApp voice notes **enabled** (any length). Processed via STT; assistant warns if slow.
- Portal access: **Magic link only**. Future: OTP + WhatsApp verify.
- Replies: **text-only** on WhatsApp. TTS return deferred.
- Language: **English only** at launch. Future: auto‑detection + per‑user voices.
- Summaries: generated asynchronously to avoid latency.
- Dedicated **Testing UI** required for validating all channels.

---

## 19) Roadmap
- OTP + WhatsApp verify for portals.
- TTS replies on WhatsApp.
- Multi‑language STT/TTS + voice personas.
- Semantic embedding of transcripts for recall.
- Live captions for realtime channels.
- Expand Testing UI into automated regression suite.

---

## 20) Data Schemas
### Agenda Schema (`agenda.json`)
```json
{
  "conferenceName": "Bellmondo Summit 2025",
  "startDate": "2025-09-15",
  "endDate": "2025-09-21",
  "venue": "Bellmondo Convention Centre, London",
  "days": [
    {
      "dayNumber": 1,
      "theme": "AI & Innovation",
      "sessions": [
        {
          "id": "sess001",
          "title": "Opening Keynote",
          "speaker": "Dr. Jane Doe",
          "startTime": "2025-09-15T09:00:00Z",
          "endTime": "2025-09-15T10:00:00Z",
          "location": "Main Hall",
          "capacity": 500,
          "registrationRequired": true
        }
      ]
    }
  ]
}
```

### Prompts Schema (`prompts.json`)
```json
{
  "systemPrompts": {
    "conferenceAssistant": {
      "role": "string",
      "context": "string",
      "personality": ["string"],
      "capabilities": ["string"],
      "limitations": ["string"]
    },
    "feedbackCollector": {
      "role": "string",
      "approach": ["string"]
    },
    "welcomeGreeter": {
      "role": "string",
      "approach": ["string"]
    }
  },
  "conversationPrompts": {
    "greeting": { "first_time": "string", "returning": "string" },
    "agendaQuery": { "template": "string", "noResults": "string" },
    "reminderTemplates": { "upcoming_15min": "string", "now_starting": "string" }
  },
  "channelSpecific": {
    "whatsapp": { "maxLength": "int", "templates": { "welcome": "string" } },
    "voice": { "tts": { "voice": "string", "speed": "float" } },
    "email": { "templates": { "subject_prefix": "string" } },
    "webchat": { "welcome_message": "string" }
  }
}
```

### Messages Schema (`messages.json`)
```json
{
  "messages": [
    {
      "id": "msg001",
      "userId": "user001",
      "channel": "web|voice|whatsapp|twilio",
      "direction": "inbound|outbound",
      "content": "string",
      "timestamp": "2025-09-15T09:15:00Z",
      "metadata": { "tokenCount": 123, "summaryApplied": false }
    }
  ]
}
```

### Feedback / Questions Schema (`questions.json`)
```json
{
  "questions": [
    {
      "id": "q001",
      "text": "How would you rate today’s sessions?",
      "type": "rating|text|multi-choice",
      "options": ["Excellent", "Good", "Average", "Poor"],
      "required": true
    }
  ]
}
```

---

## 21) Developer Aids
- **API contracts included** (sample payloads for WhatsApp, Twilio, WebRTC, Web Chat).
- **Schemas embedded** for agenda, prompts, messages, questions.
- **Database schema outlined** with key tables.
- **Testing UI defined** to validate each channel.
- **Replay harness** for debugging.
- **Error handling matrix (to add)**: map common error cases (e.g., STT timeout, Twilio drop) to fallback flows.
- **.env template (to add)**: list required credentials (Twilio SID/token, WhatsApp token, OpenAI API key, SendGrid key).

---

