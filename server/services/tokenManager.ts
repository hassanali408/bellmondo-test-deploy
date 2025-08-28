/**
 * Token Management Service
 * 
 * Handles context window optimization, message history truncation,
 * and conversation summarization for efficient API usage.
 */

import { storage } from '../storage';
import type { ConversationContext } from '../config/ai-prompts';

// Token limits for different models
const MODEL_LIMITS = {
  'gpt-4o': 128000,
  'gpt-4o-mini': 128000,
  'gpt-4': 8192,
  'gpt-3.5-turbo': 16384,
} as const;

// Rough token estimation (more accurate than character count)
const TOKENS_PER_CHARACTER = 0.25; // Conservative estimate
const TOKENS_PER_MESSAGE_OVERHEAD = 10; // System overhead per message

interface TokenEstimate {
  systemPrompt: number;
  messages: number;
  total: number;
  overhead: number;
}

interface ContextOptimizationResult {
  optimizedHistory: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp?: Date;
    channel?: string;
  }>;
  tokenEstimate: TokenEstimate;
  truncationApplied: boolean;
  messagesIncluded: number;
  messagesDropped: number;
  summarySections?: string[];
}

export class TokenManager {
  private model: keyof typeof MODEL_LIMITS;
  private maxTokens: number;
  private reservedTokensForResponse: number;

  constructor(model: keyof typeof MODEL_LIMITS = 'gpt-4o', reservedTokensForResponse = 1000) {
    this.model = model;
    this.maxTokens = MODEL_LIMITS[model];
    this.reservedTokensForResponse = reservedTokensForResponse;
  }

  /**
   * Estimate token count for text (rough approximation)
   */
  estimateTokens(text: string): number {
    if (!text) return 0;
    
    // Basic estimation based on character count and common patterns
    const baseTokens = Math.ceil(text.length * TOKENS_PER_CHARACTER);
    
    // Adjust for common patterns that use fewer tokens
    const wordCount = text.split(/\s+/).length;
    const adjustedTokens = Math.max(wordCount * 0.75, baseTokens * 0.8);
    
    return Math.ceil(adjustedTokens);
  }

  /**
   * Estimate total tokens for a conversation context
   */
  estimateContextTokens(systemPrompt: string, messages: any[]): TokenEstimate {
    const systemPromptTokens = this.estimateTokens(systemPrompt);
    
    let messagesTokens = 0;
    let overhead = 0;
    
    for (const message of messages) {
      messagesTokens += this.estimateTokens(message.content || '');
      overhead += TOKENS_PER_MESSAGE_OVERHEAD;
    }
    
    const total = systemPromptTokens + messagesTokens + overhead;
    
    return {
      systemPrompt: systemPromptTokens,
      messages: messagesTokens,
      total,
      overhead
    };
  }

  /**
   * Optimize conversation context to fit within token limits
   */
  async optimizeContext(context: ConversationContext, systemPrompt: string): Promise<ContextOptimizationResult> {
    const { conversationHistory } = context;
    
    // Calculate available tokens for conversation history
    const systemPromptTokens = this.estimateTokens(systemPrompt);
    const availableTokens = this.maxTokens - systemPromptTokens - this.reservedTokensForResponse;
    
    console.log(`🔢 Token budget: ${availableTokens} tokens available for conversation history`);
    
    // If no history, return empty result
    if (!conversationHistory || conversationHistory.length === 0) {
      return {
        optimizedHistory: [],
        tokenEstimate: {
          systemPrompt: systemPromptTokens,
          messages: 0,
          total: systemPromptTokens,
          overhead: 0
        },
        truncationApplied: false,
        messagesIncluded: 0,
        messagesDropped: 0
      };
    }

    // Start with recent messages and work backwards
    const recentMessages = [...conversationHistory].reverse();
    const includedMessages: typeof conversationHistory = [];
    let currentTokens = 0;
    let messagesDropped = 0;

    for (const message of recentMessages) {
      const messageTokens = this.estimateTokens(message.content) + TOKENS_PER_MESSAGE_OVERHEAD;
      
      if (currentTokens + messageTokens > availableTokens) {
        // Check if we should add summary blocks for dropped messages
        messagesDropped = recentMessages.length - includedMessages.length;
        break;
      }
      
      includedMessages.unshift(message); // Add to beginning to maintain order
      currentTokens += messageTokens;
    }

    // Generate summary for dropped messages if significant
    let summarySections: string[] = [];
    if (messagesDropped > 3) {
      try {
        const droppedMessages = conversationHistory.slice(0, conversationHistory.length - includedMessages.length);
        const summary = await this.generateConversationSummary(droppedMessages);
        summarySections = [summary];
        
        // Add summary as a synthetic assistant message at the beginning
        const summaryTokens = this.estimateTokens(summary) + TOKENS_PER_MESSAGE_OVERHEAD;
        
        if (summaryTokens < availableTokens * 0.2) { // Only if summary is less than 20% of budget
          includedMessages.unshift({
            role: 'assistant',
            content: `[Previous conversation summary: ${summary}]`,
            timestamp: droppedMessages[0]?.timestamp,
            channel: 'system'
          });
          currentTokens += summaryTokens;
        }
      } catch (error) {
        console.error('Failed to generate conversation summary:', error);
      }
    }

    const finalEstimate = this.estimateContextTokens(systemPrompt, includedMessages);
    
    console.log(`🔢 Context optimization result: ${includedMessages.length} messages, ${finalEstimate.total} tokens, ${messagesDropped} dropped`);

    return {
      optimizedHistory: includedMessages,
      tokenEstimate: finalEstimate,
      truncationApplied: messagesDropped > 0,
      messagesIncluded: includedMessages.length,
      messagesDropped,
      summarySections
    };
  }

  /**
   * Generate a concise summary of conversation messages
   * This is a simple fallback - the main summarization uses conversationSummarizer service
   */
  private async generateConversationSummary(messages: Array<{role: string; content: string}>): Promise<string> {
    if (messages.length === 0) return '';
    
    const conversationText = messages
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n');

    // Simple extractive summary for now - in production, this could use OpenAI
    const keyTopics = this.extractKeyTopics(conversationText);
    const userQuestions = messages
      .filter(msg => msg.role === 'user')
      .map(msg => msg.content)
      .slice(-3); // Last 3 user questions

    let summary = '';
    if (keyTopics.length > 0) {
      summary += `Topics discussed: ${keyTopics.join(', ')}. `;
    }
    if (userQuestions.length > 0) {
      summary += `Recent questions: ${userQuestions.join('; ')}.`;
    }

    return summary.trim() || 'Previous conversation context available.';
  }

  /**
   * Extract key topics from conversation text (simple keyword extraction)
   */
  private extractKeyTopics(text: string): string[] {
    const conferenceKeywords = [
      'agenda', 'schedule', 'session', 'speaker', 'keynote', 'workshop',
      'networking', 'registration', 'venue', 'room', 'time', 'email',
      'whatsapp', 'escalate', 'admin', 'help', 'information'
    ];

    const words = text.toLowerCase().split(/\W+/);
    const topics = conferenceKeywords.filter(keyword => 
      words.includes(keyword) || words.some(word => word.includes(keyword))
    );

    return [...new Set(topics)].slice(0, 5); // Max 5 unique topics
  }

  /**
   * Log token usage to database for analytics
   */
  async logTokenUsage(
    conversationId: string,
    tokensUsed: number,
    truncationApplied: boolean,
    turnId?: string
  ): Promise<void> {
    try {
      await storage.logTokenUsage({
        conversationId,
        turnId: turnId || `turn_${Date.now()}`,
        usedTokens: tokensUsed,
        maxTokens: this.maxTokens,
        truncationApplied
      });
    } catch (error) {
      console.error('Failed to log token usage:', error);
    }
  }

  /**
   * Check if conversation should be summarized based on token usage
   */
  shouldSummarizeConversation(tokensUsed: number, conversationLength: number): boolean {
    const highTokenUsage = tokensUsed > 3000;
    const longConversation = conversationLength > 20;
    const approachingLimit = tokensUsed > (this.maxTokens * 0.7);

    return highTokenUsage || longConversation || approachingLimit;
  }

  /**
   * Get token budget breakdown for debugging
   */
  getTokenBudget(systemPromptTokens: number): {
    total: number;
    systemPrompt: number;
    reserved: number;
    available: number;
    utilizationPercent: number;
  } {
    const available = this.maxTokens - systemPromptTokens - this.reservedTokensForResponse;
    
    return {
      total: this.maxTokens,
      systemPrompt: systemPromptTokens,
      reserved: this.reservedTokensForResponse,
      available,
      utilizationPercent: Math.round((systemPromptTokens / this.maxTokens) * 100)
    };
  }
}

// Export singleton instance
export const tokenManager = new TokenManager();