import { Router } from 'express';
import { storage } from '../storage';
import { elevenLabsService } from '../services/elevenlabs';
import { embeddingService } from '../services/embeddings';
import { z } from 'zod';

const router = Router();

// Schema for voice model selection
const voiceModelSchema = z.object({
  userId: z.string().uuid(),
  voiceModel: z.enum(['openai', 'elevenlabs'])
});

// Schema for ElevenLabs session creation
const elevenLabsSessionSchema = z.object({
  userId: z.string().uuid(),
  systemPrompt: z.string().optional(),
  firstMessage: z.string().optional()
});

/**
 * Update user's voice model preference
 */
router.post('/voice-model', async (req, res) => {
  try { 
    const { userId, voiceModel } = voiceModelSchema.parse(req.body);
    
    // Update user preferences
    const user = await storage.getUserByUuid(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatedPreferences = {
      ...user.preferences,
      voiceModel
    };

    await storage.updateUserPreferences(userId, updatedPreferences);
    
    res.json({ 
      success: true, 
      voiceModel,
      message: `Voice model updated to ${voiceModel}` 
    });
  } catch (error: any) {
    console.error('Voice model update error:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * Get user's current voice model preference
 */
router.get('/voice-model/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await storage.getUserByUuid(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const voiceModel = user.preferences?.voiceModel || 'openai';
    
    res.json({ voiceModel });
  } catch (error: any) {
    console.error('Voice model fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Create ElevenLabs conversation session
 */
router.post('/elevenlabs/session', async (req, res) => {
  try {
    const { userId, systemPrompt, firstMessage } = elevenLabsSessionSchema.parse(req.body);
    
    // Get default prompts if not provided
    const finalSystemPrompt = systemPrompt || elevenLabsService.getDefaultSystemPrompt();
    const finalFirstMessage = firstMessage || elevenLabsService.getDefaultFirstMessage();
    
    const session = await elevenLabsService.createSession(userId, finalSystemPrompt, finalFirstMessage);
    
    res.json({
      success: true,
      session: {
        conversationId: session.conversationId,
        websocketUrl: session.websocketUrl,
        provider: 'elevenlabs'
      }
    });
  } catch (error: any) {
    console.error('ElevenLabs session creation error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * End ElevenLabs conversation
 */
router.delete('/elevenlabs/session/:conversationId', async (req, res) => {
  try {
    const { conversationId } = req.params;
    
    await elevenLabsService.endConversation(conversationId);
    
    res.json({ success: true, message: 'Conversation ended' });
  } catch (error: any) {
    console.error('ElevenLabs session end error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get ElevenLabs conversation history
 */
router.get('/elevenlabs/history/:conversationId', async (req, res) => {
  try {
    const { conversationId } = req.params;
    
    const history = await elevenLabsService.getConversationHistory(conversationId);
    
    res.json({ success: true, history });
  } catch (error: any) {
    console.error('ElevenLabs history fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get ElevenLabs signed URL for conversation
 */
router.get('/elevenlabs/signed-url', async (req, res) => {
  try {
    const { userId } = req.query;
    
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const { signedUrl, agentId, dynamicVariables } = await elevenLabsService.getSignedUrl(userId);
    
    res.json({
      success: true,
      signedUrl,
      agentId,
      dynamicVariables
    });
  } catch (error: any) {
    console.error('ElevenLabs signed URL error:', error);
    res.status(500).json({ error: error.message });
  }
});

export { router as voiceRouter };