import { db } from '../db';
import { adminSupportTickets, adminResponses, users, conversations, messages } from '@shared/schema';
import { eq, desc, and } from 'drizzle-orm';
import { CommunicationService } from './communicationService';

export class ChatFeedbackService {
  /**
   * Feed admin response back into user's chat context
   */
  static async feedResponseToChat(
    ticketId: string,
    adminResponse: string
  ): Promise<{
    success: boolean;
    message?: string;
    error?: string;
  }> {
    try {
      // Get the support ticket with user and conversation info
      const [ticketData] = await db
        .select({
          ticket: adminSupportTickets,
          user: users,
          conversation: conversations,
        })
        .from(adminSupportTickets)
        .leftJoin(users, eq(adminSupportTickets.userId, users.id))
        .leftJoin(conversations, eq(adminSupportTickets.conversationId, conversations.id))
        .where(eq(adminSupportTickets.id, ticketId));

      if (!ticketData) {
        return { success: false, error: 'Support ticket not found' };
      }

      // Create a system message in the conversation
      if (ticketData.conversation) {
        await db.insert(messages).values({
          conversationId: ticketData.conversation.id,
          direction: 'outbound',
          content: `**Admin Response:** ${adminResponse}`,
          channel: ticketData.conversation.channel,
          metadata: {
            isAdminResponse: true,
            ticketId: ticketId,
          } as any,
        });
      }

      // Send notification to user
      if (ticketData.user) {
        const notificationContent = `
Hello ${ticketData.user.name || 'there'}!

Our admin team has responded to your support request: "${ticketData.ticket.subject}"

**Response:**
${adminResponse}

This response has also been added to your conversation history. You can continue chatting with the AI assistant, and it will have context of this admin response.

If you have follow-up questions, feel free to continue our conversation!

Best regards,
Conference Support Team
        `.trim();

        // Send notifications via preferred channels
        const notifications: Promise<any>[] = [];
        
        if (ticketData.user.email) {
          notifications.push(
            CommunicationService.sendMessage({
              content: notificationContent,
              method: 'email',
              to: ticketData.user.email,
              subject: `✅ Admin Response: ${ticketData.ticket.subject}`,
              userId: ticketData.user.id,
            })
          );
        }

        if (ticketData.user.phone) {
          const whatsappContent = `Hello ${ticketData.user.name || 'there'}! Our admin team responded to your support request:\n\n${adminResponse}\n\nThis has been added to your chat history. Continue our conversation for follow-up questions!`;
          
          notifications.push(
            CommunicationService.sendMessage({
              content: whatsappContent,
              method: 'whatsapp',
              to: ticketData.user.phone,
              userId: ticketData.user.id,
            })
          );
        }

        // Wait for all notifications to send
        await Promise.allSettled(notifications);
      }

      return {
        success: true,
        message: 'Admin response fed back to chat and user notified successfully',
      };
    } catch (error: any) {
      console.error('Failed to feed response to chat:', error);
      return {
        success: false,
        error: error.message || 'Failed to feed response to chat',
      };
    }
  }

  /**
   * Get conversation context for admin review
   */
  static async getConversationContext(
    conversationId: string,
    messageCount: number = 10
  ): Promise<{
    success: boolean;
    messages?: any[];
    error?: string;
  }> {
    try {
      const conversationMessages = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(desc(messages.timestamp))
        .limit(messageCount);

      return {
        success: true,
        messages: conversationMessages.reverse(), // Reverse to get chronological order
      };
    } catch (error: any) {
      console.error('Failed to get conversation context:', error);
      return {
        success: false,
        error: error.message || 'Failed to get conversation context',
      };
    }
  }

  /**
   * Add admin escalation message to conversation
   */
  static async addEscalationMessage(
    conversationId: string,
    userMessage: string,
    ticketId: string
  ): Promise<void> {
    try {
      await db.insert(messages).values({
        conversationId,
        direction: 'outbound',
        content: `🎫 **Admin Escalation**: Your request has been forwarded to our admin team. Support ticket #${ticketId.slice(-8)} created. You'll receive a personal response via email and WhatsApp within a few hours.`,
        channel: 'system',
        metadata: {
          isEscalationMessage: true,
          ticketId: ticketId,
          originalUserMessage: userMessage,
        } as any,
      });
    } catch (error) {
      console.error('Failed to add escalation message:', error);
      // Non-critical error, don't throw
    }
  }
}