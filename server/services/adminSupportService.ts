import { db } from '../db';
import { adminSupportTickets, adminResponses, users, conversations, messages, type AdminSupportTicket } from '@shared/schema';
import { eq, desc } from 'drizzle-orm';
import { CommunicationService } from './communicationService';

export interface CreateSupportTicketRequest {
  userId: string;
  conversationId?: string;
  userMessage: string;
  category?: 'technical' | 'agenda' | 'logistics' | 'complaint' | 'general';
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  aiContext?: string;
  channel?: string;
}

export interface AdminNotificationContent {
  ticketId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  subject: string;
  userMessage: string;
  category: string;
  priority: string;
  channel?: string;
  aiContext?: string;
}

export class AdminSupportService {
  /**
   * Create a support ticket and notify admin
   */
  static async createSupportTicket(request: CreateSupportTicketRequest): Promise<{
    success: boolean;
    ticketId?: string;
    error?: string;
  }> {
    try {
      // Get user info for better context
      const [user] = await db.select().from(users).where(eq(users.id, request.userId));
      
      if (!user) {
        return { success: false, error: 'User not found' };
      }

      // Create support ticket
      const [ticket] = await db
        .insert(adminSupportTickets)
        .values({
          userId: request.userId,
          conversationId: request.conversationId,
          subject: this.generateSubject(request.category || 'general', request.userMessage),
          userMessage: request.userMessage,
          aiContext: request.aiContext,
          category: request.category || 'general',
          priority: request.priority || 'normal',
          metadata: {
            channel: request.channel,
            userContactPreference: this.determineContactPreference(user.email || undefined, user.phone || undefined),
          },
        })
        .returning();

      // Send notification to admin (could be email, dashboard notification, etc.)
      await this.notifyAdminOfNewTicket({
        ticketId: ticket.id,
        userName: user.name || undefined,
        userEmail: user.email || undefined,
        userPhone: user.phone || undefined,
        subject: ticket.subject,
        userMessage: request.userMessage,
        category: request.category || 'general',
        priority: request.priority || 'normal',
        channel: request.channel,
        aiContext: request.aiContext,
      });

      // Update ticket metadata to track notification sent
      await db
        .update(adminSupportTickets)
        .set({
          metadata: {
            ...ticket.metadata,
            notificationsSent: {
              escalated: { email: true, timestamp: new Date().toISOString() },
            },
          },
          updatedAt: new Date(),
        })
        .where(eq(adminSupportTickets.id, ticket.id));

      return {
        success: true,
        ticketId: ticket.id,
      };
    } catch (error: any) {
      console.error('Failed to create support ticket:', error);
      return {
        success: false,
        error: error.message || 'Failed to create support ticket',
      };
    }
  }

  /**
   * Admin responds to a support ticket
   */
  static async respondToTicket(
    ticketId: string,
    responseText: string,
    isInternal: boolean = false
  ): Promise<{
    success: boolean;
    responseId?: string;
    error?: string;
  }> {
    try {
      // Get ticket and user info
      const [ticket] = await db
        .select()
        .from(adminSupportTickets)
        .where(eq(adminSupportTickets.id, ticketId));

      if (!ticket) {
        return { success: false, error: 'Ticket not found' };
      }

      // Create response
      const [response] = await db
        .insert(adminResponses)
        .values({
          ticketId,
          responseText,
          isInternal,
          sentToUser: !isInternal, // Only sent to user if not internal
        })
        .returning();

      // If not internal, send notification to user
      if (!isInternal) {
        const [user] = await db.select().from(users).where(eq(users.id, ticket.userId));
        
        if (user) {
          // Feed response back to chat if there's a conversation - this handles all notifications
          if (ticket.conversationId) {
            const { ChatFeedbackService } = await import('./chatFeedbackService');
            await ChatFeedbackService.feedResponseToChat(ticketId, responseText);
          } else {
            // Only send direct notifications if no conversation context
            await this.notifyUserOfResponse(ticket, user, responseText);
          }
          
          // Update response metadata with delivery status
          await db
            .update(adminResponses)
            .set({
              sentAt: new Date(),
              metadata: {
                sentVia: this.getSentChannels(user.email || undefined, user.phone || undefined),
              },
            })
            .where(eq(adminResponses.id, response.id));
        }

        // Update ticket status and timestamp
        await db
          .update(adminSupportTickets)
          .set({
            status: 'resolved',
            adminResponse: responseText,
            respondedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(adminSupportTickets.id, ticketId));
      }

      return {
        success: true,
        responseId: response.id,
      };
    } catch (error: any) {
      console.error('Failed to respond to ticket:', error);
      return {
        success: false,
        error: error.message || 'Failed to respond to ticket',
      };
    }
  }

  /**
   * Get open support tickets for admin dashboard
   */
  static async getOpenTickets(): Promise<any[]> {
    try {
      const tickets = await db
        .select({
          ticket: adminSupportTickets,
          user: {
            name: users.name,
            email: users.email,
            phone: users.phone,
          },
        })
        .from(adminSupportTickets)
        .leftJoin(users, eq(adminSupportTickets.userId, users.id))
        .where(eq(adminSupportTickets.status, 'open'))
        .orderBy(desc(adminSupportTickets.createdAt));

      return tickets;
    } catch (error) {
      console.error('Failed to get open tickets:', error);
      return [];
    }
  }

  /**
   * Get all support tickets for admin dashboard (open, resolved, etc.)
   */
  static async getAllTickets(): Promise<any[]> {
    try {
      const tickets = await db
        .select({
          ticket: adminSupportTickets,
          user: {
            name: users.name,
            email: users.email,
            phone: users.phone,
          },
        })
        .from(adminSupportTickets)
        .leftJoin(users, eq(adminSupportTickets.userId, users.id))
        .orderBy(desc(adminSupportTickets.createdAt));

      return tickets;
    } catch (error) {
      console.error('Failed to get all tickets:', error);
      return [];
    }
  }

  /**
   * Generate subject line for support ticket
   */
  private static generateSubject(category: string, userMessage: string): string {
    const categoryTitles: Record<string, string> = {
      technical: 'Technical Issue',
      agenda: 'Agenda Question',
      logistics: 'Logistics Help',
      complaint: 'User Complaint',
      general: 'General Support',
    };

    const title = categoryTitles[category] || 'General Support';
    const preview = userMessage.length > 50 ? userMessage.substring(0, 50) + '...' : userMessage;
    return `${title}: ${preview}`;
  }

  /**
   * Determine user's preferred contact method
   */
  private static determineContactPreference(email?: string, phone?: string): 'email' | 'whatsapp' | 'both' {
    if (email && phone) return 'both';
    if (email) return 'email';
    if (phone) return 'whatsapp';
    return 'email'; // Default fallback
  }

  /**
   * Get channels that were used to send notifications
   */
  private static getSentChannels(email?: string, phone?: string): ('email' | 'whatsapp')[] {
    const channels: ('email' | 'whatsapp')[] = [];
    if (email) channels.push('email');
    if (phone) channels.push('whatsapp');
    return channels;
  }

  /**
   * Notify admin of new support ticket
   */
  private static async notifyAdminOfNewTicket(content: AdminNotificationContent): Promise<void> {
    try {
      // Get all admin users with notification preferences
      const { adminUsers } = await import('@shared/schema');
      const admins = await db.select().from(adminUsers);
      
      const baseUrl = process.env.REPLIT_DEV_DOMAIN ? 
        `https://${process.env.REPLIT_DEV_DOMAIN}` : 
        `http://localhost:${process.env.PORT || 5000}`;
      
      const emailContent = `
New support ticket created:

**Ticket ID:** ${content.ticketId}
**User:** ${content.userName || 'Unknown'} (${content.userEmail || content.userPhone || 'No contact'})
**Category:** ${content.category.toUpperCase()}
**Priority:** ${content.priority.toUpperCase()}
**Channel:** ${content.channel || 'Unknown'}

**User Message:**
${content.userMessage}

${content.aiContext ? `**AI Context:**\n${content.aiContext}` : ''}

**Next Steps:**
1. Review the ticket in the admin dashboard
2. Respond to the user via the support system
3. User will be notified automatically via their preferred contact method

Access admin dashboard: ${baseUrl}/admin/support
      `.trim();

      const whatsappContent = `🎫 New Support Ticket

**${content.subject}**

From: ${content.userName || 'User'} (${content.category})
Priority: ${content.priority.toUpperCase()}

"${content.userMessage}"

View details: ${baseUrl}/admin/support`;

      // Send notifications to all admins based on their preferences
      for (const admin of admins) {
        const prefs = admin.notificationPreferences || { email: true, dashboard: true, supportTickets: true };
        
        if (prefs.supportTickets) {
          // Email notification
          if (prefs.email && admin.email) {
            await CommunicationService.sendMessage({
              content: emailContent,
              method: 'email',
              to: admin.email,
              subject: `🎫 New Support Ticket: ${content.subject}`,
            });
          }
          
          // WhatsApp notification
          if (prefs.whatsapp && admin.phone) {
            await CommunicationService.sendMessage({
              content: whatsappContent,
              method: 'whatsapp',
              to: admin.phone,
            });
          }
        }
      }

      // Fallback to environment variables if no admins configured
      if (admins.length === 0) {
        const fallbackEmail = process.env.ADMIN_EMAIL || process.env.GMAIL_USER;
        const fallbackPhone = process.env.ADMIN_PHONE;
        
        if (fallbackEmail) {
          await CommunicationService.sendMessage({
            content: emailContent,
            method: 'email',
            to: fallbackEmail,
            subject: `🎫 New Support Ticket: ${content.subject}`,
          });
        }
        
        if (fallbackPhone) {
          await CommunicationService.sendMessage({
            content: whatsappContent,
            method: 'whatsapp',
            to: fallbackPhone,
          });
        }
      }
      
    } catch (error) {
      console.error('Failed to notify admin of new ticket:', error);
    }
  }

  /**
   * Notify user when admin responds
   */
  private static async notifyUserOfResponse(
    ticket: any,
    user: any,
    responseText: string
  ): Promise<void> {
    try {
      const notificationContent = `
Hello ${user.name || 'there'}!

An admin has responded to your support request about "${ticket.subject}".

**Admin Response:**
${responseText}

If you have any follow-up questions, please don't hesitate to reach out through the conference assistant.

Best regards,
Conference Support Team
      `.trim();

      // Send via email if available
      if (user.email) {
        await CommunicationService.sendMessage({
          content: notificationContent,
          method: 'email',
          to: user.email,
          subject: `✅ Response to Your Support Request: ${ticket.subject}`,
        });
      }

      // Send via WhatsApp if available
      if (user.phone) {
        const whatsappContent = `Hello ${user.name || 'there'}! An admin has responded to your support request:\n\n${responseText}\n\nIf you have follow-up questions, please contact us through the conference assistant.`;
        
        await CommunicationService.sendMessage({
          content: whatsappContent,
          method: 'whatsapp',
          to: user.phone,
        });
      }
    } catch (error) {
      console.error('Failed to notify user of response:', error);
    }
  }
}