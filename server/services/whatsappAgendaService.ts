import { TwilioService } from './twilioService';
import { AgendaTemplateService } from './agendaTemplateService';
import { storage } from '../storage';

export class WhatsAppAgendaService {
  
  /**
   * Send daily agenda to user via WhatsApp
   */
  static async sendDailyAgenda(userPhone: string, date?: string): Promise<boolean> {
    try {
      console.log('📅 Generating daily agenda template for WhatsApp...');
      
      const agendaTemplate = await AgendaTemplateService.generateDailyAgendaTemplate(date);
      
      console.log('📤 Sending daily agenda via WhatsApp...');
      const sent = await TwilioService.sendWhatsAppMessage(userPhone, agendaTemplate);
      
      if (sent) {
        console.log('✅ Daily agenda sent successfully via WhatsApp');
        await storage.logActivity('info', 'Daily agenda sent via WhatsApp', {
          phone: userPhone,
          date: date || 'today'
        });
        return true;
      } else {
        console.log('❌ Failed to send daily agenda via WhatsApp');
        return false;
      }
    } catch (error) {
      console.error('❌ Error sending daily agenda via WhatsApp:', error);
      return false;
    }
  }

  /**
   * Send next session info to user via WhatsApp
   */
  static async sendNextSessionInfo(userPhone: string): Promise<boolean> {
    try {
      console.log('⏭️ Generating next session template for WhatsApp...');
      
      const nextSessionTemplate = await AgendaTemplateService.generateNextSessionTemplate();
      
      console.log('📤 Sending next session info via WhatsApp...');
      const sent = await TwilioService.sendWhatsAppMessage(userPhone, nextSessionTemplate);
      
      if (sent) {
        console.log('✅ Next session info sent successfully via WhatsApp');
        await storage.logActivity('info', 'Next session info sent via WhatsApp', {
          phone: userPhone
        });
        return true;
      } else {
        console.log('❌ Failed to send next session info via WhatsApp');
        return false;
      }
    } catch (error) {
      console.error('❌ Error sending next session info via WhatsApp:', error);
      return false;
    }
  }

  /**
   * Send session details to user via WhatsApp
   */
  static async sendSessionDetails(userPhone: string, sessionId: string): Promise<boolean> {
    try {
      console.log('📋 Generating session details template for WhatsApp...');
      
      const sessionDetailsTemplate = await AgendaTemplateService.generateSessionDetailsTemplate(sessionId);
      
      console.log('📤 Sending session details via WhatsApp...');
      const sent = await TwilioService.sendWhatsAppMessage(userPhone, sessionDetailsTemplate);
      
      if (sent) {
        console.log('✅ Session details sent successfully via WhatsApp');
        await storage.logActivity('info', 'Session details sent via WhatsApp', {
          phone: userPhone,
          sessionId
        });
        return true;
      } else {
        console.log('❌ Failed to send session details via WhatsApp');
        return false;
      }
    } catch (error) {
      console.error('❌ Error sending session details via WhatsApp:', error);
      return false;
    }
  }

  /**
   * Send search results to user via WhatsApp
   */
  static async sendSearchResults(userPhone: string, searchTerm: string): Promise<boolean> {
    try {
      console.log('🔍 Generating search results template for WhatsApp...');
      
      const searchResultsTemplate = await AgendaTemplateService.generateSearchResultsTemplate(searchTerm);
      
      console.log('📤 Sending search results via WhatsApp...');
      const sent = await TwilioService.sendWhatsAppMessage(userPhone, searchResultsTemplate);
      
      if (sent) {
        console.log('✅ Search results sent successfully via WhatsApp');
        await storage.logActivity('info', 'Search results sent via WhatsApp', {
          phone: userPhone,
          searchTerm
        });
        return true;
      } else {
        console.log('❌ Failed to send search results via WhatsApp');
        return false;
      }
    } catch (error) {
      console.error('❌ Error sending search results via WhatsApp:', error);
      return false;
    }
  }

  /**
   * Handle agenda-related WhatsApp commands
   */
  static async handleAgendaCommand(userPhone: string, command: string): Promise<boolean> {
    try {
      console.log('🔧 Handling agenda command via WhatsApp:', command);
      
      const normalizedCommand = command.trim().toLowerCase();
      
      // Handle different agenda commands
      if (normalizedCommand === 'agenda' || normalizedCommand === 'schedule' || normalizedCommand === 'today') {
        return await this.sendDailyAgenda(userPhone);
      }
      
      if (normalizedCommand === 'next' || normalizedCommand === 'upcoming') {
        return await this.sendNextSessionInfo(userPhone);
      }
      
      if (normalizedCommand.startsWith('search ')) {
        const searchTerm = command.substring(7).trim();
        if (searchTerm) {
          return await this.sendSearchResults(userPhone, searchTerm);
        } else {
          const message = '🔍 Please provide a search term. Example: "search AI" or "search workshop"';
          return await TwilioService.sendWhatsAppMessage(userPhone, message);
        }
      }
      
      if (normalizedCommand.startsWith('session ') || normalizedCommand.startsWith('details ')) {
        const sessionId = command.split(' ')[1];
        if (sessionId) {
          return await this.sendSessionDetails(userPhone, sessionId);
        } else {
          const message = '📋 Please provide a session ID. Example: "session 123" or "details abc-456"';
          return await TwilioService.sendWhatsAppMessage(userPhone, message);
        }
      }
      
      // Default help message
      const helpMessage = `📚 *Agenda Commands*\n\n` +
        `• Reply "AGENDA" for today's schedule\n` +
        `• Reply "NEXT" for upcoming sessions\n` +
        `• Reply "SEARCH [topic]" to find sessions\n` +
        `• Reply "SESSION [ID]" for session details\n` +
        `• Reply "HELP" for this message\n\n` +
        `💡 Example: "search AI workshop" or "session sess-001"`;
      
      return await TwilioService.sendWhatsAppMessage(userPhone, helpMessage);
      
    } catch (error) {
      console.error('❌ Error handling agenda command via WhatsApp:', error);
      return false;
    }
  }

  /**
   * Send agenda reminder to user via WhatsApp
   */
  static async sendAgendaReminder(userPhone: string, sessionId: string, minutesUntilStart: number): Promise<boolean> {
    try {
      console.log('⏰ Generating agenda reminder template for WhatsApp...');
      
      const session = await storage.getAgendaSessionById(sessionId);
      if (!session) {
        console.log('❌ Session not found for reminder');
        return false;
      }

      const reminderMessage = `⏰ *Session Reminder*\n\n` +
        `*${session.title}* starts in ${minutesUntilStart} minutes\n\n` +
        `👤 *Speaker:* ${session.speaker || 'TBD'}\n` +
        `⏰ *Time:* ${this.formatTime(session.startTime.toISOString())} - ${this.formatTime(session.endTime.toISOString())}\n` +
        `📍 *Location:* ${session.location || 'TBD'}\n` +
        `🏷️ *Type:* ${session.sessionType}\n\n` +
        `💡 *Quick Actions:*\n` +
        `• Reply "DETAILS" for full session info\n` +
        `• Reply "DIRECTIONS" for venue help\n` +
        `• Reply "AGENDA" for today's schedule\n` +
        `• Reply "STOP REMINDERS" to unsubscribe`;

      console.log('📤 Sending agenda reminder via WhatsApp...');
      const sent = await TwilioService.sendWhatsAppMessage(userPhone, reminderMessage);
      
      if (sent) {
        console.log('✅ Agenda reminder sent successfully via WhatsApp');
        await storage.logActivity('info', 'Agenda reminder sent via WhatsApp', {
          phone: userPhone,
          sessionId,
          minutesUntilStart
        });
        return true;
      } else {
        console.log('❌ Failed to send agenda reminder via WhatsApp');
        return false;
      }
    } catch (error) {
      console.error('❌ Error sending agenda reminder via WhatsApp:', error);
      return false;
    }
  }

  /**
   * Format time for display
   */
  private static formatTime(isoTime: string): string {
    try {
      const date = new Date(isoTime);
      return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch (error) {
      return isoTime;
    }
  }
}
