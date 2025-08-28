import { Router } from 'express';
import { CommunicationService } from '../services/communicationService';
import { storage } from '../storage';

const router = Router();

// Send message via communication method
router.post('/send', async (req, res) => {
  try {
    const { content, method, to, subject, userId } = req.body;

    if (!content || !method || !to) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: content, method, to'
      });
    }

    const result = await CommunicationService.sendMessage({
      content,
      method,
      to,
      subject,
      userId
    });

    // Log activity if userId provided
    if (userId && result.success) {
      await storage.logActivity('info', `Message sent via ${method}`, {
        userId,
        method,
        recipient: to,
        messageId: result.messageId
      });
    }

    res.json(result);
  } catch (error: any) {
    console.error('Communication API error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Communication service error'
    });
  }
});

export default router;