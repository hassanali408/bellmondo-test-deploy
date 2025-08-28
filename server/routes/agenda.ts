import { Router } from 'express';
import { WhatsAppAgendaService } from '../services/whatsappAgendaService';
import { storage } from '../storage';

const router = Router();

/**
 * Send agenda to WhatsApp
 * POST /api/agenda/send-whatsapp
 */
router.post('/send-whatsapp', async (req, res) => {
  try {
    const { phone, type, date, sessionId, searchTerm } = req.body;
    
    if (!phone) {
      return res.status(400).json({ 
        error: 'Phone number is required',
        message: 'Please provide a valid phone number to send agenda information'
      });
    }

    let success = false;
    let message = '';

    switch (type) {
      case 'daily':
        success = await WhatsAppAgendaService.sendDailyAgenda(phone, date);
        message = success ? 'Daily agenda sent successfully' : 'Failed to send daily agenda';
        break;
        
      case 'next':
        success = await WhatsAppAgendaService.sendNextSessionInfo(phone);
        message = success ? 'Next session info sent successfully' : 'Failed to send next session info';
        break;
        
      case 'session':
        if (!sessionId) {
          return res.status(400).json({ 
            error: 'Session ID is required',
            message: 'Please provide a session ID for session details'
          });
        }
        success = await WhatsAppAgendaService.sendSessionDetails(phone, sessionId);
        message = success ? 'Session details sent successfully' : 'Failed to send session details';
        break;
        
      case 'search':
        if (!searchTerm) {
          return res.status(400).json({ 
            error: 'Search term is required',
            message: 'Please provide a search term to find sessions'
          });
        }
        success = await WhatsAppAgendaService.sendSearchResults(phone, searchTerm);
        message = success ? 'Search results sent successfully' : 'Failed to send search results';
        break;
        
      default:
        return res.status(400).json({ 
          error: 'Invalid agenda type',
          message: 'Valid types are: daily, next, session, search'
        });
    }

    if (success) {
      res.json({ 
        success: true, 
        message,
        type,
        phone 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        error: 'Failed to send agenda',
        message,
        type,
        phone 
      });
    }

  } catch (error: any) {
    console.error('❌ Error in agenda send-whatsapp endpoint:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error',
      message: 'Failed to process agenda request'
    });
  }
});

/**
 * Handle agenda command from WhatsApp
 * POST /api/agenda/command
 */
router.post('/command', async (req, res) => {
  try {
    const { phone, command } = req.body;
    
    if (!phone || !command) {
      return res.status(400).json({ 
        error: 'Phone and command are required',
        message: 'Please provide both phone number and command'
      });
    }

    console.log('🔧 Processing agenda command:', { phone, command });
    
    const success = await WhatsAppAgendaService.handleAgendaCommand(phone, command);
    
    if (success) {
      res.json({ 
        success: true, 
        message: 'Agenda command processed successfully',
        phone,
        command 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        error: 'Failed to process agenda command',
        phone,
        command 
      });
    }

  } catch (error: any) {
    console.error('❌ Error in agenda command endpoint:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error',
      message: 'Failed to process agenda command'
    });
  }
});

/**
 * Get agenda data for a specific date
 * GET /api/agenda/daily/:date
 */
router.get('/daily/:date', async (req, res) => {
  try {
    const { date } = req.params;
    
    if (!date) {
      return res.status(400).json({ 
        error: 'Date parameter is required',
        message: 'Please provide a date in YYYY-MM-DD format'
      });
    }

    const agendaDay = await storage.getAgendaDayByDate(date);
    if (!agendaDay) {
      return res.status(404).json({ 
        error: 'No agenda found',
        message: `No sessions scheduled for ${date}`
      });
    }

    const sessions = await storage.getAgendaSessionsByDayId(agendaDay.id);
    
    res.json({
      success: true,
      data: {
        date: agendaDay.date,
        theme: agendaDay.theme,
        dayNumber: agendaDay.dayNumber,
        title: agendaDay.title,
        sessions: sessions.map(session => ({
          id: session.id,
          title: session.title,
          description: session.description,
          speaker: session.speaker,
          startTime: session.startTime,
          endTime: session.endTime,
          location: session.location,
          sessionType: session.sessionType,
          capacity: session.capacity,
          registrationRequired: session.registrationRequired
        }))
      }
    });

  } catch (error: any) {
    console.error('❌ Error in agenda daily endpoint:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error',
      message: 'Failed to fetch agenda data'
    });
  }
});

/**
 * Get next upcoming session
 * GET /api/agenda/next
 */
router.get('/next', async (req, res) => {
  try {
    const nextSession = await storage.getNextUpcomingSession();
    
    if (!nextSession) {
      return res.status(404).json({ 
        error: 'No upcoming sessions',
        message: 'No upcoming sessions scheduled'
      });
    }

    const agendaDay = await storage.getAgendaDayByDate(nextSession.dayId);
    
    res.json({
      success: true,
      data: {
        id: nextSession.id,
        title: nextSession.title,
        description: nextSession.description,
        speaker: nextSession.speaker,
        startTime: nextSession.startTime,
        endTime: nextSession.endTime,
        location: nextSession.location,
        sessionType: nextSession.sessionType,
        capacity: nextSession.capacity,
        registrationRequired: nextSession.registrationRequired,
        day: agendaDay ? {
          date: agendaDay.date,
          theme: agendaDay.theme,
          title: agendaDay.title
        } : null
      }
    });

  } catch (error: any) {
    console.error('❌ Error in agenda next endpoint:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error',
      message: 'Failed to fetch next session'
    });
  }
});

/**
 * Search sessions
 * GET /api/agenda/search?q=:query
 */
router.get('/search', async (req, res) => {
  try {
    const { q: query } = req.query;
    
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ 
        error: 'Search query is required',
        message: 'Please provide a search query parameter'
      });
    }

    const results = await storage.searchAgendaSessions(query);
    
    res.json({
      success: true,
      data: {
        query,
        count: results.length,
        results: results.map(session => ({
          id: session.id,
          title: session.title,
          speaker: session.speaker,
          startTime: session.startTime,
          location: session.location,
          sessionType: session.sessionType,
          day: {
            theme: (session as any).day?.theme || 'General'
          }
        }))
      }
    });

  } catch (error: any) {
    console.error('❌ Error in agenda search endpoint:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error',
      message: 'Failed to search sessions'
    });
  }
});

export default router;
