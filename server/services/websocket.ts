import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { storage } from '../storage';

export interface WSMessage {
  type: string;
  data: any;
  userId?: string;
  channel?: string;
}

export class ConferenceWebSocketService {
  private wss: WebSocketServer;
  private connections = new Map<string, WebSocket>();
  private adminConnections = new Set<WebSocket>();

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.setupWebSocketServer();
  }

  private setupWebSocketServer() {
    this.wss.on('connection', (ws: WebSocket, request) => {
      console.log('WebSocket connection established');
      
      ws.on('message', async (data: Buffer) => {
        try {
          const message: WSMessage = JSON.parse(data.toString());
          await this.handleMessage(ws, message);
        } catch (error) {
          console.error('WebSocket message error:', error);
          ws.send(JSON.stringify({ type: 'error', data: 'Invalid message format' }));
        }
      });

      ws.on('close', () => {
        // Clean up connections
        this.connections.forEach((socket, userId) => {
          if (socket === ws) {
            this.connections.delete(userId);
          }
        });
        this.adminConnections.delete(ws);
        console.log('WebSocket connection closed');
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });
  }

  private async handleMessage(ws: WebSocket, message: WSMessage) {
    switch (message.type) {
      case 'auth':
        await this.handleAuth(ws, message);
        break;
      case 'admin_auth':
        await this.handleAdminAuth(ws, message);
        break;
      case 'chat_message':
        await this.handleChatMessage(ws, message);
        break;
      case 'get_conversations':
        await this.handleGetConversations(ws, message);
        break;
      case 'get_dashboard_data':
        await this.handleGetDashboardData(ws);
        break;
      default:
        ws.send(JSON.stringify({ type: 'error', data: 'Unknown message type' }));
    }
  }

  private async handleAuth(ws: WebSocket, message: WSMessage) {
    const { uuid } = message.data;
    
    try {
      const user = await storage.getUserByUuid(uuid);
      if (!user) {
        console.log('Auth failed: Invalid user UUID:', uuid);
        ws.send(JSON.stringify({ type: 'auth_error', data: 'Invalid user UUID' }));
        ws.close(4001, 'Invalid credentials');
        return;
      }

      console.log('User authenticated:', user.id, user.name);
      this.connections.set(user.id, ws);
      ws.send(JSON.stringify({ 
        type: 'auth_success', 
        data: { userId: user.id, name: user.name, email: user.email } 
      }));
    } catch (error) {
      console.error('Authentication error:', error);
      ws.send(JSON.stringify({ type: 'auth_error', data: 'Authentication failed' }));
      ws.close(4002, 'Authentication failed');
    }
  }

  private async handleAdminAuth(ws: WebSocket, message: WSMessage) {
    // TODO: Implement proper admin authentication
    this.adminConnections.add(ws);
    ws.send(JSON.stringify({ type: 'admin_auth_success' }));
  }

  private async handleChatMessage(ws: WebSocket, message: WSMessage) {
    const { userId, content, channel = 'web' } = message.data;
    
    try {
      // Find or create conversation
      let conversation = await storage.getConversationsByUser(userId).then(convs => 
        convs.find(c => c.channel === channel && c.status === 'active')
      );
      
      if (!conversation) {
        conversation = await storage.createConversation({
          userId,
          channel,
          status: 'active',
        });
      }

      // Store user message
      await storage.createMessage({
        conversationId: conversation.id,
        direction: 'inbound',
        content,
        channel,
      });

      // Generate AI response using conferenceAI service
      const { conferenceAI } = await import('../services/openai');
      
      // Get user info and conversation history
      const user = await storage.getUser(userId);
      const messages = await storage.getMessagesByConversation(conversation.id);
      const currentSessions = await storage.getCurrentSessions();
      
      const aiResponse = await conferenceAI.generateResponse({
        userId,
        channel,
        conversationHistory: messages.map(msg => ({
          role: msg.direction === 'inbound' ? 'user' : 'assistant',
          content: msg.content,
          timestamp: new Date(msg.timestamp),
          channel: msg.channel,
        })),
        currentTime: new Date(),
        agenda: {
          currentSession: currentSessions[0],
          upcomingSession: currentSessions[1],
        },
        userInfo: user ? {
          name: user.name || undefined,
          email: user.email || undefined,
          preferences: user.preferences || undefined,
        } : undefined,
      });
      
      await storage.createMessage({
        conversationId: conversation.id,
        direction: 'outbound',
        content: aiResponse.response,
        channel,
        tokenUsage: aiResponse.tokensUsed,
      });

      // Send response back to user
      ws.send(JSON.stringify({
        type: 'chat_response',
        data: {
          conversationId: conversation.id,
          content: aiResponse.response,
          timestamp: new Date(),
        },
      }));

      // Broadcast to admin dashboards
      this.broadcastToAdmins({
        type: 'new_message',
        data: {
          userId,
          channel,
          content,
          timestamp: new Date(),
        },
      });

    } catch (error) {
      console.error('Chat message error:', error);
      const fallbackResponse = "I'm experiencing technical difficulties. Please try again or contact conference staff for assistance.";
      
      ws.send(JSON.stringify({
        type: 'chat_response',
        data: {
          content: fallbackResponse,
          timestamp: new Date(),
        },
      }));
    }
  }

  private async handleGetConversations(ws: WebSocket, message: WSMessage) {
    try {
      const conversations = await storage.getRecentConversations(20);
      ws.send(JSON.stringify({
        type: 'conversations_data',
        data: conversations,
      }));
    } catch (error) {
      ws.send(JSON.stringify({ type: 'error', data: 'Failed to fetch conversations' }));
    }
  }

  private async handleGetDashboardData(ws: WebSocket) {
    try {
      const [metrics, channelStatus, tokenUsage] = await Promise.all([
        storage.getDashboardMetrics(),
        storage.getChannelStatus(),
        storage.getTokenUsageStats(),
      ]);

      ws.send(JSON.stringify({
        type: 'dashboard_data',
        data: {
          metrics,
          channelStatus,
          tokenUsage,
        },
      }));
    } catch (error) {
      ws.send(JSON.stringify({ type: 'error', data: 'Failed to fetch dashboard data' }));
    }
  }

  private broadcastToAdmins(message: any) {
    this.adminConnections.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    });
  }

  // Public methods for other services to broadcast updates
  public broadcastUserUpdate(userId: string, data: any) {
    const ws = this.connections.get(userId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  public broadcastAdminUpdate(data: any) {
    this.broadcastToAdmins(data);
  }
}
