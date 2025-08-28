import { Router } from 'express';
import { embeddingService } from '../services/embeddings';
import { z } from 'zod';

const router = Router();

// Schema for semantic search
const searchSchema = z.object({
  query: z.string().min(1, 'Query cannot be empty'),
  userId: z.string().uuid().optional(),
  limit: z.number().min(1).max(50).default(10),
  threshold: z.number().min(0).max(1).default(0.7)
});

// Schema for conversation search
const conversationSearchSchema = z.object({
  query: z.string().min(1, 'Query cannot be empty'),
  userId: z.string().uuid().optional()
});

// Schema for generating embeddings
const generateEmbeddingSchema = z.object({
  messageId: z.string().uuid(),
  content: z.string().min(1),
  contentType: z.enum(['message', 'summary', 'topic']).default('message')
});

/**
 * Search for similar messages using semantic search
 */
router.post('/messages', async (req, res) => {
  try {
    const { query, userId, limit, threshold } = searchSchema.parse(req.body);
    
    const results = await embeddingService.searchSimilarMessages(query, userId, limit, threshold);
    
    res.json({
      success: true,
      query,
      results: results.map(result => ({
        messageId: result.messageId,
        content: result.content,
        contentType: result.contentType,
        similarity: Math.round(result.similarity * 100) / 100, // Round to 2 decimal places
        timestamp: result.timestamp
      })),
      count: results.length
    });
  } catch (error: any) {
    console.error('Semantic message search error:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * Search for conversations by semantic meaning
 */
router.post('/conversations', async (req, res) => {
  try {
    const { query, userId } = conversationSearchSchema.parse(req.body);
    
    const results = await embeddingService.searchConversations(query, userId);
    
    res.json({
      success: true,
      query,
      results: results.map(result => ({
        conversationId: result.conversationId,
        averageSimilarity: Math.round(result.averageSimilarity * 100) / 100,
        relevantMessages: result.relevantMessages.map(msg => ({
          content: msg.content,
          similarity: Math.round(msg.similarity * 100) / 100,
          timestamp: msg.timestamp
        }))
      })),
      count: results.length
    });
  } catch (error: any) {
    console.error('Semantic conversation search error:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * Get semantic context for a query
 */
router.post('/context', async (req, res) => {
  try {
    const { query, userId } = conversationSearchSchema.parse(req.body);
    const maxTokens = parseInt(req.query.maxTokens as string) || 2000;
    
    const context = await embeddingService.getSemanticContext(query, userId, maxTokens);
    
    res.json({
      success: true,
      query,
      context,
      tokenEstimate: Math.ceil(context.length / 4)
    });
  } catch (error: any) {
    console.error('Semantic context error:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * Generate and store embedding for a specific message
 */
router.post('/embed', async (req, res) => {
  try {
    const { messageId, content, contentType } = generateEmbeddingSchema.parse(req.body);
    
    await embeddingService.storeMessageEmbedding(messageId, content, contentType);
    
    res.json({
      success: true,
      message: `Embedding generated and stored for message ${messageId}`,
      contentType
    });
  } catch (error: any) {
    console.error('Embedding generation error:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * Generate embeddings for messages that don't have them
 */
router.post('/generate-missing', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    
    await embeddingService.generateMissingEmbeddings(limit);
    
    res.json({
      success: true,
      message: `Embeddings generated for up to ${limit} missing messages`
    });
  } catch (error: any) {
    console.error('Batch embedding generation error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Health check for embedding service
 */
router.get('/health', async (req, res) => {
  try {
    // Test embedding generation with a simple query
    const testEmbedding = await embeddingService.generateEmbedding('test');
    
    res.json({
      success: true,
      message: 'Embedding service is healthy',
      embeddingDimensions: testEmbedding.length
    });
  } catch (error: any) {
    console.error('Embedding service health check failed:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Embedding service is not available',
      details: error.message 
    });
  }
});

export { router as searchRouter };