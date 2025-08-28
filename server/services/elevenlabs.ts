import axios from "axios";

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
// const ELEVENLABS_AGENT_ID = 'agent_2501k2py6aqvfzmr86q7gemy07dn';

const ELEVENLABS_AGENT_ID = process.env.ELEVENLABS_AGENT_ID;

interface ElevenLabsConversationConfig {
  agent_id: string;
  turn_detection: {
    type: "server_vad";
    silence_duration_ms: number;
    prefix_padding_ms: number;
  };
  conversation_config_override?: {
    variables?: {
      rain_belmondo_system_prompt?: string;
      rain_belmondo_first_message?: string;
      rain_user_id?: string;
    };
  };
}

export class ElevenLabsService {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || ELEVENLABS_API_KEY || "";
    this.checkApiKey();
  }

  private checkApiKey(): void {
    if (!this.apiKey) {
      throw new Error(
        "ElevenLabs API key is required. Please add ELEVENLABS_API_KEY to your environment variables.",
      );
    }
  }

  /**
   * Get signed URL for ElevenLabs conversation (recommended approach)
   */
  async getSignedUrl(userId: string): Promise<{
    signedUrl: string;
    agentId: string;
    dynamicVariables: Record<string, any>;
  }> {
    this.checkApiKey();
    try {
      const agentId = ELEVENLABS_AGENT_ID || "temp-agent-id";
      
      console.log('🔄 Getting ElevenLabs signed URL for agent:', agentId, 'user:', userId);
      
      // Get signed URL from ElevenLabs (no variables in URL - they're passed to SDK)
      const response = await axios.get(
        `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
        {
          headers: {
            "xi-api-key": this.apiKey,
          },
        },
      );

      if (!response.data.signed_url) {
        throw new Error("Failed to get signed URL from ElevenLabs");
      }

      // Get user context for enhanced voice experience
      const { storage } = await import('../storage');
      const user = await storage.getUserByUuid(userId);
      
      // Get conversation history for context
      let conversationContext = '';
      if (user) {
        const conversations = await storage.getConversationsByUser(userId);
        const textConversations = conversations.filter(c => c.channel === 'web_text');
        if (textConversations.length > 0) {
          const recentMessages = await storage.getMessagesByConversation(textConversations[0].id);
          const lastFewMessages = recentMessages.slice(-5); // Last 5 messages for context
          conversationContext = lastFewMessages.map(m => 
            `${m.direction === 'inbound' ? 'User' : 'Assistant'}: ${m.content}`
          ).join('\n');
        }
      }

      // Build comprehensive system prompt with conversation context
      const { buildSystemPrompt } = await import('../config/ai-prompts');
      const contextualPrompt = buildSystemPrompt({
        userId,
        userName: user?.name || undefined,
        channel: 'web_voice',
        conversationHistory: conversationContext ? conversationContext.split('\n').map(line => {
          const [role, ...contentParts] = line.split(': ');
          return {
            role: role.toLowerCase() === 'user' ? 'user' : 'assistant',
            content: contentParts.join(': ')
          };
        }) : []
      });

      // Prepare dynamic variables for the SDK
      const dynamicVariables = {
        rain_user_id: userId, // This is the key variable for tools to work
        user_id: userId,      // ElevenLabs standard user_id parameter (critical for webhooks)
        user_name: user?.name || '',
        user_email: user?.email || '',
        rain_belmondo_system_prompt: contextualPrompt, // Pass the full contextual prompt
        rain_belmondo_first_message: user?.name ? 
          `Hello ${user.name}! I'm your Conference AI Assistant. How can I help you today?` :
          "Hello! I'm your Conference AI Assistant. How can I help you today?",
      };

      // Debug logging for voice chat setup
      console.log('🎙️ ElevenLabs Voice Chat Debug:', {
        userId,
        userName: user?.name || 'Unknown',
        userEmail: user?.email || 'No email',
        agentId,
        hasConversationContext: !!conversationContext,
        contextLength: conversationContext.length,
        systemPromptLength: contextualPrompt.length,
        dynamicVariables: Object.keys(dynamicVariables),
        conversationHistoryItems: conversationContext ? conversationContext.split('\n').length : 0,
        timestamp: new Date().toISOString()
      });

      return {
        signedUrl: response.data.signed_url,
        agentId: agentId,
        dynamicVariables: dynamicVariables,
      };
    } catch (error: any) {
      console.error(
        "ElevenLabs signed URL error:",
        error.response?.data || error.message,
      );
      throw new Error(
        `Failed to get ElevenLabs signed URL: ${error.response?.data?.detail || error.message}`,
      );
    }
  }

  /**
   * Create a new ElevenLabs conversation session (legacy method)
   */
  async createSession(
    userId: string,
    systemPrompt?: string,
    firstMessage?: string,
  ): Promise<{
    conversationId: string;
    websocketUrl: string;
  }> {
    this.checkApiKey();
    try {
      const config: ElevenLabsConversationConfig = {
        agent_id: ELEVENLABS_AGENT_ID || "temp-agent-id",
        turn_detection: {
          type: "server_vad",
          silence_duration_ms: 200,
          prefix_padding_ms: 300,
        },
      };

      // Add custom prompts and user ID for webhook access
      if (systemPrompt || firstMessage || userId) {
        config.conversation_config_override = {
          variables: {},
        };

        if (systemPrompt && config.conversation_config_override.variables) {
          config.conversation_config_override.variables.rain_belmondo_system_prompt =
            systemPrompt;
        }

        if (firstMessage && config.conversation_config_override.variables) {
          config.conversation_config_override.variables.rain_belmondo_first_message =
            firstMessage;
        }

        // Always pass user ID for webhook tool access
        if (config.conversation_config_override.variables) {
          config.conversation_config_override.variables.rain_user_id = userId;
        }

        // Always pass user ID for webhook tool access
        if (config.conversation_config_override.variables) {
          config.conversation_config_override.variables.rain_user_id = userId;
        }
      }

      // Use the correct ElevenLabs Conversational AI endpoint
      // First, we need to get a signed URL for the conversation
      const agentId = ELEVENLABS_AGENT_ID || "temp-agent-id";
      
      console.log('🔄 Creating ElevenLabs session with agent:', agentId);
      
      const signedUrlResponse = await axios.get(
        `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
        {
          headers: {
            "xi-api-key": this.apiKey,
          },
        },
      );

      if (!signedUrlResponse.data.signed_url) {
        throw new Error("Failed to get signed URL from ElevenLabs");
      }

      // Generate conversation ID for tracking
      const conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      return {
        conversationId: conversationId,
        websocketUrl: signedUrlResponse.data.signed_url,
        agentId: this.agentId,
      };
    } catch (error: any) {
      console.error(
        "ElevenLabs session creation error:",
        error.response?.data || error.message,
      );
      throw new Error(
        `Failed to create ElevenLabs session: ${error.response?.data?.detail || error.message}`,
      );
    }
  }

  /**
   * Get the default system prompt for conference AI assistant
   */
  async getDefaultSystemPrompt(): Promise<string> {
    const { buildSystemPrompt } = await import('../config/ai-prompts');
    // Create minimal context for ElevenLabs voice session
    const context = {
      userId: 'elevenlabs-session',
      channel: 'web_voice' as const,
      conversationHistory: [],
    };
    return buildSystemPrompt(context);
  }

  /**
   * Get the default first message for voice conversations
   */
  async getDefaultFirstMessage(): Promise<string> {
    const { getFirstMessage } = await import('../config/ai-prompts');
    return getFirstMessage('web_voice');
  }

  /**
   * Create a WebSocket connection to ElevenLabs
   */
  async createWebSocketConnection(websocketUrl: string): Promise<any> {
    const { WebSocket } = await import("ws");
    return new WebSocket(websocketUrl);
  }

  /**
   * End an ElevenLabs conversation
   */
  async endConversation(conversationId: string): Promise<void> {
    this.checkApiKey();
    try {
      await axios.delete(
        `https://api.elevenlabs.io/v1/convai/conversations/${conversationId}`,
        {
          headers: {
            "xi-api-key": this.apiKey,
          },
        },
      );
    } catch (error: any) {
      console.error(
        "ElevenLabs conversation end error:",
        error.response?.data || error.message,
      );
      throw new Error(
        `Failed to end ElevenLabs conversation: ${error.response?.data?.detail || error.message}`,
      );
    }
  }

  /**
   * Get conversation history from ElevenLabs
   */
  async getConversationHistory(conversationId: string): Promise<any[]> {
    this.checkApiKey();
    try {
      const response = await axios.get(
        `https://api.elevenlabs.io/v1/convai/conversations/${conversationId}`,
        {
          headers: {
            "xi-api-key": this.apiKey,
          },
        },
      );

      return response.data.conversation_history || [];
    } catch (error: any) {
      console.error(
        "ElevenLabs history fetch error:",
        error.response?.data || error.message,
      );
      throw new Error(
        `Failed to fetch ElevenLabs conversation history: ${error.response?.data?.detail || error.message}`,
      );
    }
  }

  /**
   * Sync ElevenLabs conversation to database using transcript data
   */
  async syncConversationToDatabase(
    elevenLabsConversationId: string, 
    userId: string, 
    dbConversationId?: string,
    transcriptData?: any[]
  ): Promise<{ conversationId: string; messagesSynced: number }> {
    try {
      // Import storage dynamically to avoid circular dependencies
      const { storage } = await import('../storage');
      
      let messages = transcriptData || [];
      
      // If no transcript data provided, try to get from ElevenLabs API
      if (!messages || messages.length === 0) {
        try {
          messages = await this.getConversationHistory(elevenLabsConversationId);
        } catch (apiError) {
          console.log('⚠️ Could not fetch from ElevenLabs API, transcript data needed for sync');
          return { conversationId: '', messagesSynced: 0 };
        }
      }

      console.log(`🔍 Syncing ElevenLabs conversation ${elevenLabsConversationId} with ${messages.length} messages`);
      
      // Create or get database conversation
      let conversation;
      if (dbConversationId) {
        conversation = await storage.getConversation(dbConversationId);
      }
      
      if (!conversation) {
        conversation = await storage.createConversation({
          userId: userId,
          channel: 'web_voice',
          status: 'active',
          metadata: {
            voiceEngine: 'elevenlabs',
            elevenLabsConversationId
          }
        });
      }

      let messagesSynced = 0;
      
      // Process and store each message
      for (const message of messages) {
        try {
          // Extract message content from different possible fields
          const content = message.message || message.content || message.text || '';
          const role = message.role || 'unknown';
          const timeInCall = message.time_in_call_secs || 0;
          
          if (!content || content.trim() === '') {
            console.log(`⚠️ Skipping empty message for role: ${role}`);
            continue;
          }

          // Check if message already exists by content and timestamp to avoid duplicates
          const existingMessages = await storage.getMessagesByConversation(conversation.id);
          const messageExists = existingMessages.some(existing => 
            existing.content === content && 
            existing.direction === (role === 'user' ? 'inbound' : 'outbound')
          );
          
          if (messageExists) {
            console.log(`⚠️ Message already exists: ${content.substring(0, 50)}...`);
            continue;
          }

          // Determine message direction
          const direction = role === 'user' ? 'inbound' : 'outbound';
          
          // Create message with proper timestamp
          await storage.createMessage({
            conversationId: conversation.id,
            direction,
            content,
            channel: 'web_voice',
            timestamp: new Date(),
            metadata: {
              voiceEngine: 'elevenlabs',
              elevenLabsConversationId,
              timeInCall,
              role
            }
          });
          
          messagesSynced++;
          console.log(`✅ Synced ${direction} message: ${content.substring(0, 100)}...`);
          
        } catch (msgError) {
          console.error('Error syncing individual message:', msgError);
          // Continue with other messages
        }
      }

      console.log(`📝 Successfully synced ${messagesSynced} messages from ElevenLabs conversation ${elevenLabsConversationId}`);
      
      return {
        conversationId: conversation.id,
        messagesSynced
      };
    } catch (error) {
      console.error('Failed to sync ElevenLabs conversation to database:', error);
      throw error;
    }
  }
}

export const elevenLabsService = new ElevenLabsService();
