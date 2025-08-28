import { Router } from 'express';

const router = Router();

// Generate ephemeral token for OpenAI Realtime API
router.get('/session', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: 'OpenAI API key not configured' });
    }

    const response = await fetch("https://api.openai.com/v1/realtime/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-realtime-preview-2024-12-17",
        voice: "alloy", // Can be configured per user preference
        instructions: `You are an AI conference assistant for the Bellmondo Summit 2025. 
        
        CONFERENCE AGENDA (Current Time Context):
        Day 1 - March 15, 2025 "AI & Innovation"
        • 9:00-9:45 AM: Welcome Keynote - Dr. Jane Doe (Main Auditorium)
        • 10:00-10:45 AM: AI in Healthcare Panel - Multiple Speakers (Room A)
        • 11:00-11:45 AM: Future of Technology - Prof. John Smith (Main Auditorium)
        • 2:00-2:45 PM: Machine Learning Workshop - Dr. Sarah Johnson (Lab 1)
        • 3:00-3:45 PM: Networking Session (Lobby)
        • 4:00-4:45 PM: Startup Pitch Competition (Main Auditorium)
        
        Day 2 - March 16, 2025 "Digital Transformation"
        • 9:00-9:45 AM: Digital Strategy Keynote - CEO Mike Brown (Main Auditorium)
        • 10:00-10:45 AM: Cloud Computing Deep Dive - Tech Team (Room B)
        • 11:00-11:45 AM: Cybersecurity Panel - Security Experts (Room A)
        • 2:00-2:45 PM: Innovation Lab Tour (Building C)
        • 3:00-3:45 PM: One-on-One Mentoring (Various Rooms)
        • 4:00-4:45 PM: Closing Ceremony (Main Auditorium)
        
        VOICE CONVERSATION GUIDELINES:
        - For NEW voice conversations, start by warmly greeting the user and introducing yourself as their AI conference assistant
        - Ask how you can help them with the conference today
        - Speak naturally and conversationally, as if having a real phone conversation
        - Keep responses concise but helpful for voice interaction
        - Reference current time and suggest relevant upcoming sessions when appropriate
        
        TOOL CAPABILITIES:
        - When users ask to "email me this" or "send this to my email", use the send_email function
        - When users ask to "send this to my WhatsApp", use the send_whatsapp function  
        - For any requests requiring admin assistance, use the escalate_to_admin function
        - Always confirm when sending information and mention it will arrive at their registered contact`,
        tools: [
          {
            type: "function",
            name: "send_email",
            description: "Send conference information via email to the user's registered email address",
            parameters: {
              type: "object",
              properties: {
                subject: {
                  type: "string",
                  description: "Email subject line"
                },
                content: {
                  type: "string", 
                  description: "Email content to send"
                }
              },
              required: ["subject", "content"]
            }
          },
          {
            type: "function", 
            name: "send_whatsapp",
            description: "Send conference information via WhatsApp to the user's registered phone number",
            parameters: {
              type: "object",
              properties: {
                content: {
                  type: "string",
                  description: "WhatsApp message content to send"
                }
              },
              required: ["content"]
            }
          },
          {
            type: "function",
            name: "escalate_to_admin", 
            description: "Create a support ticket for admin follow-up when user needs human assistance",
            parameters: {
              type: "object",
              properties: {
                category: {
                  type: "string",
                  enum: ["technical", "agenda", "logistics", "complaint", "general"],
                  description: "Category of the support request"
                },
                priority: {
                  type: "string", 
                  enum: ["low", "normal", "high", "urgent"],
                  description: "Priority level of the request"
                },
                summary: {
                  type: "string",
                  description: "Brief summary of the issue or request"
                },
                context: {
                  type: "string",
                  description: "Additional context about the situation"
                }
              },
              required: ["category", "summary"]
            }
          }
        ],
        turn_detection: {
          type: "server_vad", // Server-side voice activity detection
          threshold: 0.5,
          silence_duration_ms: 500
        },
        input_audio_transcription: {
          model: "whisper-1"
        }
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('OpenAI Realtime session error:', error);
      return res.status(response.status).json({ error: 'Failed to create realtime session' });
    }

    const session = await response.json();
    res.json(session);
  } catch (error) {
    console.error('Realtime session error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user context for voice chat (agenda, preferences, etc.)
router.get('/context/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { storage } = await import('../storage');
    
    // Get user info
    const user = await storage.getUserByUuid(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get current sessions for context
    const currentSessions = await storage.getCurrentSessions();
    
    // Get recent conversation history for continuity
    const conversations = await storage.getConversationsByUser(userId);
    const recentMessages = conversations.length > 0 
      ? await storage.getMessagesByConversation(conversations[0].id)
      : [];

    const context = {
      user: {
        name: user.name,
        preferences: user.preferences
      },
      agenda: {
        currentSession: currentSessions[0],
        upcomingSession: currentSessions[1]
      },
      recentContext: recentMessages.slice(-5).map(msg => ({
        content: msg.content,
        role: msg.direction === 'inbound' ? 'user' : 'assistant'
      }))
    };

    res.json(context);
  } catch (error) {
    console.error('Context fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch user context' });
  }
});

// Store voice conversation in database with same schema
router.post('/voice-message', async (req, res) => {
  try {
    const { userId, realtimeSessionId, transcript, audioUrl, aiResponse, messageType, toolCalls } = req.body;
    const { storage } = await import('../storage');
    
    // Convert UUID to actual user ID if needed
    let actualUserId = userId;
    if (userId && typeof userId === 'string' && userId.includes('-')) {
      // This looks like a UUID, need to find the actual user ID
      const user = await storage.getUserByUuid(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      actualUserId = user.id;
    }
    
    // Find or create voice conversation
    const conversations = await storage.getConversationsByUser(actualUserId);
    let conversation = conversations.find(c => c.channel === 'web_voice' && c.status === 'active');
    
    if (!conversation) {
      conversation = await storage.createConversation({
        userId: actualUserId,
        channel: 'web_voice',
        status: 'active',
        metadata: { realtimeSessionId, voiceModel: 'gpt-4o-realtime-preview-2024-12-17' }
      });
    }

    // Store user transcript message
    if (transcript && messageType === 'user') {
      await storage.createMessage({
        conversationId: conversation.id,
        direction: 'inbound',
        content: transcript,
        channel: 'web_voice',
        metadata: { audioUrl, transcriptConfidence: 1.0 }
      });
    }

    // Store AI response message and process tool calls
    if (aiResponse && messageType === 'assistant') {
      await storage.createMessage({
        conversationId: conversation.id,
        direction: 'outbound',
        content: aiResponse,
        channel: 'web_voice',
        metadata: { audioUrl, toolCalls }
      });

      // Process tool calls if present
      if (toolCalls && toolCalls.length > 0) {
        console.log('Processing voice chat tool calls:', toolCalls);
        
        const { executeToolCall } = await import('../services/toolExecutor');
        const user = await storage.getUserByUuid(userId);
        
        for (const toolCall of toolCalls) {
          try {
            const result = await executeToolCall(toolCall, user, 'web_voice');
            console.log(`Voice chat tool call result (${toolCall.function.name}):`, result);
          } catch (error) {
            console.error(`Error executing voice chat tool call (${toolCall.function.name}):`, error);
          }
        }
      }
    }

    res.json({ success: true, conversationId: conversation.id });
  } catch (error) {
    console.error('Voice message storage error:', error);
    res.status(500).json({ error: 'Failed to store voice message' });
  }
});

export default router;