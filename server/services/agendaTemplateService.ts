import { storage } from '../storage';
import type { AgendaDay, AgendaSession } from '@shared/schema';

export interface AgendaTemplateData {
  dailyAgenda?: {
    date: string;
    theme: string;
    sessions: Array<{
      title: string;
      speaker: string;
      startTime: string;
      endTime: string;
      location: string;
      sessionType: string;
      registrationRequired: boolean;
    }>;
  };
  nextSession?: {
    title: string;
    speaker: string;
    startTime: string;
    endTime: string;
    location: string;
    sessionType: string;
    minutesUntilStart: number;
  };
  sessionDetails?: {
    title: string;
    description: string;
    speaker: string;
    startTime: string;
    endTime: string;
    location: string;
    sessionType: string;
    capacity: number;
    registrationRequired: boolean;
  };
  searchResults?: {
    searchTerm: string;
    results: Array<{
      title: string;
      speaker: string;
      startTime: string;
      location: string;
      dayTheme: string;
    }>;
  };
}

export class AgendaTemplateService {
  
  /**
   * Generate daily agenda template for WhatsApp
   */
  static async generateDailyAgendaTemplate(date?: string): Promise<string> {
    try {
      // Get agenda data for the specified date or today
      const targetDate = date || new Date().toISOString().split('T')[0];
      const agendaData = await this.getAgendaDataForDate(targetDate);
      
      if (!agendaData || agendaData.sessions.length === 0) {
        return `📅 No sessions scheduled for ${targetDate}`;
      }

      const formattedDate = new Date(targetDate).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      let template = `📅 *Bellmondo Summit 2025 - ${formattedDate}*\n\n`;
      template += `🎯 *Theme: ${agendaData.theme}*\n\n`;
      template += `*Today's Sessions:*\n`;

      agendaData.sessions.forEach((session: any, index: number) => {
        const timeRange = `${this.formatTime(session.startTime)} - ${this.formatTime(session.endTime)}`;
        const location = session.location || 'TBD';
        const type = session.sessionType || 'presentation';
        
        template += `${index + 1}. *${session.title}*\n`;
        template += `   👤 ${session.speaker || 'TBD'}\n`;
        template += `   ⏰ ${timeRange}\n`;
        template += `   📍 ${location}\n`;
        template += `   🏷️ ${type}\n`;
        if (session.registrationRequired) {
          template += `   🔒 Registration Required\n`;
        }
        template += `\n`;
      });

      template += `💡 *Quick Actions:*\n`;
      template += `• Reply with session number for details\n`;
      template += `• Reply "NEXT" for upcoming sessions\n`;
      template += `• Reply "SEARCH [topic]" to find sessions\n`;
      template += `• Reply "HELP" for assistance`;

      return template;
    } catch (error) {
      console.error('❌ Error generating daily agenda template:', error);
      return '❌ Unable to load agenda at this time. Please try again later.';
    }
  }

  /**
   * Generate next session template for WhatsApp
   */
  static async generateNextSessionTemplate(): Promise<string> {
    try {
      const nextSession = await this.getNextSession();
      
      if (!nextSession) {
        return '📅 No upcoming sessions scheduled. Check back later for updates.';
      }

      const minutesUntilStart = Math.max(0, Math.floor((new Date(nextSession.startTime).getTime() - Date.now()) / (1000 * 60)));
      
      let template = `⏭️ *Next Session*\n\n`;
      template += `*${nextSession.title}*\n\n`;
      template += `👤 *Speaker:* ${nextSession.speaker || 'TBD'}\n`;
      template += `⏰ *Time:* ${this.formatTime(nextSession.startTime)} - ${this.formatTime(nextSession.endTime)}\n`;
      template += `📍 *Location:* ${nextSession.location || 'TBD'}\n`;
      template += `🏷️ *Type:* ${nextSession.sessionType || 'presentation'}\n\n`;

      if (minutesUntilStart > 0) {
        template += `⏳ *Starts in ${minutesUntilStart} minutes*\n\n`;
      } else {
        template += `🚀 *Starting now!*\n\n`;
      }

      template += `💡 *Quick Actions:*\n`;
      template += `• Reply "DETAILS" for full session info\n`;
      template += `• Reply "DIRECTIONS" for venue help\n`;
      template += `• Reply "AGENDA" for today's schedule`;

      return template;
    } catch (error) {
      console.error('❌ Error generating next session template:', error);
      return '❌ Unable to load next session info. Please try again later.';
    }
  }

  /**
   * Generate session details template for WhatsApp
   */
  static async generateSessionDetailsTemplate(sessionId: string): Promise<string> {
    try {
      const session = await this.getSessionById(sessionId);
      
      if (!session) {
        return '❌ Session not found. Please check the session ID and try again.';
      }

      let template = `📋 *Session Details*\n\n`;
      template += `*${session.title}*\n\n`;
      
      if (session.description) {
        template += `📝 *Description:*\n${session.description}\n\n`;
      }
      
      template += `👤 *Speaker:* ${session.speaker || 'TBD'}\n`;
      template += `⏰ *Time:* ${this.formatTime(session.startTime)} - ${this.formatTime(session.endTime)}\n`;
      template += `📍 *Location:* ${session.location || 'TBD'}\n`;
      template += `🏷️ *Type:* ${session.sessionType || 'presentation'}\n`;
      template += `👥 *Capacity:* ${session.capacity || 'Unlimited'}\n`;
      
      if (session.registrationRequired) {
        template += `🔒 *Registration Required*\n`;
      } else {
        template += `✅ *No Registration Required*\n`;
      }

      template += `\n💡 *Quick Actions:*\n`;
      if (session.registrationRequired) {
        template += `• Reply "REGISTER" to register\n`;
      }
      template += `• Reply "DIRECTIONS" for venue help\n`;
      template += `• Reply "AGENDA" for today's schedule\n`;
      template += `• Reply "NEXT" for upcoming sessions`;

      return template;
    } catch (error) {
      console.error('❌ Error generating session details template:', error);
      return '❌ Unable to load session details. Please try again later.';
    }
  }

  /**
   * Generate search results template for WhatsApp
   */
  static async generateSearchResultsTemplate(searchTerm: string): Promise<string> {
    try {
      const searchResults = await this.searchSessions(searchTerm);
      
      if (searchResults.length === 0) {
        return `🔍 *Search Results for "${searchTerm}"*\n\nNo sessions found matching your search.\n\n💡 Try:\n• Different keywords\n• Speaker names\n• Session types\n• Reply "AGENDA" for full schedule`;
      }

      let template = `🔍 *Search Results for "${searchTerm}"*\n\n`;
      template += `Found ${searchResults.length} matching session${searchResults.length > 1 ? 's' : ''}:\n\n`;

      searchResults.forEach((session: any, index: number) => {
        template += `${index + 1}. *${session.title}*\n`;
        template += `   👤 ${session.speaker || 'TBD'}\n`;
        template += `   ⏰ ${this.formatTime(session.startTime)}\n`;
        template += `   📍 ${session.location || 'TBD'}\n`;
        template += `   🎯 ${session.dayTheme}\n\n`;
      });

      template += `💡 *Quick Actions:*\n`;
      template += `• Reply with session number for details\n`;
      template += `• Reply "SEARCH [new term]" to search again\n`;
      template += `• Reply "AGENDA" for full schedule`;

      return template;
    } catch (error) {
      console.error('❌ Error generating search results template:', error);
      return '❌ Unable to search sessions. Please try again later.';
    }
  }

  /**
   * Get agenda data for a specific date
   */
  private static async getAgendaDataForDate(date: string): Promise<AgendaTemplateData['dailyAgenda'] | null> {
    try {
      // This would need to be implemented in your storage layer
      // For now, returning mock data structure
      const agendaDay = await storage.getAgendaDayByDate(date);
      if (!agendaDay) return null;

      const sessions = await storage.getAgendaSessionsByDayId(agendaDay.id);
      
      return {
        date: agendaDay.date,
        theme: agendaDay.theme || 'General',
        sessions: sessions.map(session => ({
          title: session.title,
          speaker: session.speaker || 'TBD',
          startTime: session.startTime.toISOString(),
          endTime: session.endTime.toISOString(),
          location: session.location || 'TBD',
          sessionType: session.sessionType,
          registrationRequired: session.registrationRequired || false
        }))
      };
    } catch (error) {
      console.error('❌ Error getting agenda data for date:', error);
      return null;
    }
  }

  /**
   * Get next upcoming session
   */
  private static async getNextSession(): Promise<AgendaTemplateData['nextSession'] | null> {
    try {
      // This would need to be implemented in your storage layer
      const nextSession = await storage.getNextUpcomingSession();
      if (!nextSession) return null;

      return {
        title: nextSession.title,
        speaker: nextSession.speaker || 'TBD',
        startTime: nextSession.startTime.toISOString(),
        endTime: nextSession.endTime.toISOString(),
        location: nextSession.location || 'TBD',
        sessionType: nextSession.sessionType,
        minutesUntilStart: Math.floor((new Date(nextSession.startTime).getTime() - Date.now()) / (1000 * 60))
      };
    } catch (error) {
      console.error('❌ Error getting next session:', error);
      return null;
    }
  }

  /**
   * Get session by ID
   */
  private static async getSessionById(sessionId: string): Promise<AgendaTemplateData['sessionDetails'] | null> {
    try {
      // This would need to be implemented in your storage layer
      const session = await storage.getAgendaSessionById(sessionId);
      if (!session) return null;

      return {
        title: session.title,
        description: session.description || '',
        speaker: session.speaker || 'TBD',
        startTime: session.startTime.toISOString(),
        endTime: session.endTime.toISOString(),
        location: session.location || 'TBD',
        sessionType: session.sessionType,
        capacity: session.capacity || 0,
        registrationRequired: session.registrationRequired || false
      };
    } catch (error) {
      console.error('❌ Error getting session by ID:', error);
      return null;
    }
  }

  /**
   * Search sessions by term
   */
  private static async searchSessions(searchTerm: string): Promise<AgendaTemplateData['searchResults']['results']> {
    try {
      // This would need to be implemented in your storage layer
      const results = await storage.searchAgendaSessions(searchTerm);
      
      return results.map(session => ({
        title: session.title,
        speaker: session.speaker || 'TBD',
        startTime: session.startTime.toISOString(),
        location: session.location || 'TBD',
        dayTheme: session.day?.theme || 'General'
      }));
    } catch (error) {
      console.error('❌ Error searching sessions:', error);
      return [];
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
