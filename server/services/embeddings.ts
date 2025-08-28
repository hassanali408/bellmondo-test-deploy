import OpenAI from 'openai';
import { db } from '../db';
import { messageEmbeddings, messages } from '@shared/schema';
import { eq, sql, desc } from 'drizzle-orm';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export class EmbeddingService {
  /**
   * Generate embeddings for a text using OpenAI's text-embedding-ada-002
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await openai.embeddings.create({
        model: "text-embedding-ada-002",
        input: text.replace(/\n/g, ' '), // Clean the text
      });

      return response.data[0].embedding;
    } catch (error: any) {
      console.error('OpenAI embedding generation error:', error);
      throw new Error(`Failed to generate embedding: ${error.message}`);
    }
  }

  /**
   * Store embedding for a message
   */
  async storeMessageEmbedding(messageId: string, content: string, contentType: 'message' | 'summary' | 'topic' = 'message'): Promise<void> {
    try {
      const embedding = await this.generateEmbedding(content);
      
      await db.insert(messageEmbeddings).values({
        messageId,
        embedding,
        content,
        contentType
      });

      console.log(`✅ Stored embedding for message ${messageId} (type: ${contentType})`);
    } catch (error: any) {
      console.error('Failed to store message embedding:', error);
      throw error;
    }
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magnitudeA * magnitudeB);
  }

  /**
   * Search for similar messages using vector similarity
   */
  async searchSimilarMessages(query: string, userId?: string, limit: number = 10, threshold: number = 0.7): Promise<Array<{
    messageId: string;
    content: string;
    contentType: string;
    similarity: number;
    timestamp: Date;
  }>> {
    try {
      // Generate embedding for the search query
      const queryEmbedding = await this.generateEmbedding(query);

      // Get all embeddings from database
      // Note: This is a simplified approach. For production, you'd want to use a vector database
      // like Pinecone, Weaviate, or PostgreSQL with pgvector extension
      const allEmbeddings = await db
        .select({
          id: messageEmbeddings.id,
          messageId: messageEmbeddings.messageId,
          embedding: messageEmbeddings.embedding,
          content: messageEmbeddings.content,
          contentType: messageEmbeddings.contentType,
          timestamp: messageEmbeddings.createdAt
        })
        .from(messageEmbeddings)
        .orderBy(desc(messageEmbeddings.createdAt));

      // Calculate similarities and filter by threshold
      const similarities = allEmbeddings
        .map(item => ({
          messageId: item.messageId,
          content: item.content,
          contentType: item.contentType,
          timestamp: item.timestamp,
          similarity: this.cosineSimilarity(queryEmbedding, item.embedding)
        }))
        .filter(item => item.similarity >= threshold)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit);

      console.log(`🔍 Found ${similarities.length} similar messages for query: "${query}"`);
      return similarities;
    } catch (error: any) {
      console.error('Semantic search error:', error);
      throw new Error(`Failed to search similar messages: ${error.message}`);
    }
  }

  /**
   * Get conversation context using semantic search
   */
  async getSemanticContext(query: string, userId?: string, maxTokens: number = 2000): Promise<string> {
    try {
      const similarMessages = await this.searchSimilarMessages(query, userId, 20, 0.6);
      
      if (similarMessages.length === 0) {
        return '';
      }

      // Build context from similar messages, respecting token limit
      let context = 'Relevant conversation history based on semantic similarity:\n\n';
      let tokenCount = context.length; // Rough token estimation

      for (const message of similarMessages) {
        const messageText = `[${message.timestamp.toLocaleString()}] ${message.content}\n`;
        const messageTokens = Math.ceil(messageText.length / 4); // Rough token estimation

        if (tokenCount + messageTokens > maxTokens) {
          break;
        }

        context += messageText;
        tokenCount += messageTokens;
      }

      return context;
    } catch (error: any) {
      console.error('Failed to get semantic context:', error);
      return '';
    }
  }

  /**
   * Auto-generate embeddings for existing messages that don't have them
   */
  async generateMissingEmbeddings(limit: number = 100): Promise<void> {
    try {
      // Find messages without embeddings
      const messagesWithoutEmbeddings = await db
        .select({
          id: messages.id,
          content: messages.content
        })
        .from(messages)
        .leftJoin(messageEmbeddings, eq(messages.id, messageEmbeddings.messageId))
        .where(sql`${messageEmbeddings.messageId} IS NULL`)
        .limit(limit);

      console.log(`📊 Generating embeddings for ${messagesWithoutEmbeddings.length} messages...`);

      for (const message of messagesWithoutEmbeddings) {
        try {
          await this.storeMessageEmbedding(message.id, message.content);
          // Add small delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`Failed to generate embedding for message ${message.id}:`, error);
        }
      }

      console.log(`✅ Completed embedding generation for ${messagesWithoutEmbeddings.length} messages`);
    } catch (error: any) {
      console.error('Batch embedding generation error:', error);
      throw error;
    }
  }

  /**
   * Search conversations by semantic meaning
   */
  async searchConversations(query: string, userId?: string): Promise<Array<{
    conversationId: string;
    relevantMessages: Array<{
      content: string;
      similarity: number;
      timestamp: Date;
    }>;
    averageSimilarity: number;
  }>> {
    try {
      const similarMessages = await this.searchSimilarMessages(query, userId, 50);
      
      // Group by conversation ID and calculate average similarity
      const conversationMap = new Map<string, Array<{
        content: string;
        similarity: number;
        timestamp: Date;
      }>>();

      // First, get conversation IDs for the similar messages
      const messageIds = similarMessages.map(m => m.messageId);
      if (messageIds.length === 0) return [];

      const conversationData = await db
        .select({
          messageId: messages.id,
          conversationId: messages.conversationId
        })
        .from(messages)
        .where(sql`${messages.id} = ANY(${messageIds})`);

      const messageToConversation = new Map(
        conversationData.map(item => [item.messageId, item.conversationId])
      );

      // Group similar messages by conversation
      for (const message of similarMessages) {
        const conversationId = messageToConversation.get(message.messageId);
        if (!conversationId) continue;

        if (!conversationMap.has(conversationId)) {
          conversationMap.set(conversationId, []);
        }

        conversationMap.get(conversationId)!.push({
          content: message.content,
          similarity: message.similarity,
          timestamp: message.timestamp
        });
      }

      // Calculate average similarity for each conversation and sort
      const results = Array.from(conversationMap.entries())
        .map(([conversationId, relevantMessages]) => ({
          conversationId,
          relevantMessages: relevantMessages.sort((a, b) => b.similarity - a.similarity),
          averageSimilarity: relevantMessages.reduce((sum, msg) => sum + msg.similarity, 0) / relevantMessages.length
        }))
        .sort((a, b) => b.averageSimilarity - a.averageSimilarity);

      console.log(`🔍 Found ${results.length} relevant conversations for query: "${query}"`);
      return results;
    } catch (error: any) {
      console.error('Conversation search error:', error);
      throw new Error(`Failed to search conversations: ${error.message}`);
    }
  }
}

export const embeddingService = new EmbeddingService();