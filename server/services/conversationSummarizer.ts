/**
 * Conversation Summarization Service
 * 
 * Manages conversation summaries to optimize context windows while preserving
 * important information for ongoing conversations.
 */

import OpenAI from 'openai';
import { storage } from '../storage';
import { tokenManager } from './tokenManager';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key" 
});

interface SummarizationOptions {
  maxMessagesToSummarize?: number;
  preserveRecentMessages?: number;
  compressionRatio?: number; // Target ratio (e.g., 0.3 = compress to 30% of original)
}

interface SummarizationResult {
  summary: string;
  originalMessageCount: number;
  summaryTokens: number;
  originalTokens: number;
  compressionRatio: number;
  preservedMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp?: Date;
    channel?: string;
  }>;
}

export class ConversationSummarizer {
  private model: string;

  constructor(model = 'gpt-4o') {
    this.model = model;
  }

  /**
   * Check if a conversation needs summarization
   */
  async shouldSummarizeConversation(
    conversationId: string,
    currentMessageCount: number,
    totalTokens: number
  ): Promise<boolean> {
    // Get existing summary if any
    const existingSummary = await storage.getConversationSummary(conversationId);
    
    // Criteria for summarization
    const highMessageCount = currentMessageCount > 20;
    const highTokenUsage = totalTokens > 3000;
    const noRecentSummary = !existingSummary || 
      (existingSummary && currentMessageCount > (existingSummary.messageCount + 15));
    
    return (highMessageCount || highTokenUsage) && noRecentSummary;
  }

  /**
   * Summarize a portion of conversation history
   */
  async summarizeConversation(
    conversationId: string,
    messages: Array<{
      role: 'user' | 'assistant';
      content: string;
      timestamp?: Date;
      channel?: string;
    }>,
    options: SummarizationOptions = {}
  ): Promise<SummarizationResult> {
    const {
      maxMessagesToSummarize = 50,
      preserveRecentMessages = 10,
      compressionRatio = 0.4
    } = options;

    if (messages.length <= preserveRecentMessages) {
      throw new Error('Not enough messages to summarize');
    }

    // Split messages into summarizable and preserved sections
    const messagesToSummarize = messages.slice(0, -preserveRecentMessages);
    const preservedMessages = messages.slice(-preserveRecentMessages);

    // Limit the number of messages to summarize for performance
    const limitedMessages = messagesToSummarize.slice(-maxMessagesToSummarize);

    console.log(`📝 Summarizing ${limitedMessages.length} messages, preserving ${preservedMessages.length} recent messages`);

    // Estimate original tokens
    const originalText = limitedMessages.map(m => `${m.role}: ${m.content}`).join('\n');
    const originalTokens = tokenManager.estimateTokens(originalText);

    // Create conversation context for summarization
    const conversationText = limitedMessages
      .map(msg => {
        const channelInfo = msg.channel ? ` [${msg.channel}]` : '';
        const timestamp = msg.timestamp ? ` (${msg.timestamp.toISOString()})` : '';
        return `${msg.role}${channelInfo}${timestamp}: ${msg.content}`;
      })
      .join('\n');

    // Generate summary using OpenAI
    const summary = await this.generateIntelligentSummary(conversationText, compressionRatio);
    const summaryTokens = tokenManager.estimateTokens(summary);
    const actualCompressionRatio = summaryTokens / originalTokens;

    const result: SummarizationResult = {
      summary,
      originalMessageCount: limitedMessages.length,
      summaryTokens,
      originalTokens,
      compressionRatio: actualCompressionRatio,
      preservedMessages
    };

    // Store summary in database
    await this.storeSummary(conversationId, result, messages.length);

    console.log(`✅ Summary created: ${originalTokens} → ${summaryTokens} tokens (${Math.round(actualCompressionRatio * 100)}% of original)`);

    return result;
  }

  /**
   * Generate an intelligent summary that preserves important context
   */
  private async generateIntelligentSummary(
    conversationText: string,
    targetCompressionRatio: number
  ): Promise<string> {
    const targetWords = Math.round(conversationText.split(' ').length * targetCompressionRatio);

    const prompt = `Summarize this conference assistant conversation while preserving ALL important context for continuation. Focus on:

1. **User Needs & Goals**: What the user was trying to accomplish
2. **Key Information Shared**: Specific details provided (times, locations, names, etc.)
3. **Actions Taken**: Any emails sent, WhatsApp messages, escalations, or tool usage
4. **Unresolved Issues**: Questions not fully answered or pending requests
5. **User Preferences**: Communication style, channels used, specific requirements
6. **Context Switches**: If conversation moved between different topics or channels

Target length: ~${targetWords} words. Use clear, structured format that enables seamless conversation continuation.

CONVERSATION TO SUMMARIZE:
${conversationText}

STRUCTURED SUMMARY:`;

    try {
      const completion = await openai.chat.completions.create({
        model: this.model,
        messages: [
          {
            role: 'system',
            content: 'You are an expert at creating concise but comprehensive conversation summaries that preserve essential context for AI assistants. Create summaries that enable seamless conversation continuation.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: Math.min(800, Math.round(targetWords * 1.5)), // Allow some flexibility
      });

      return completion.choices[0]?.message?.content || 'Unable to generate summary.';
    } catch (error) {
      console.error('Summary generation error:', error);
      
      // Fallback to extractive summary
      return this.createExtractiveSummary(conversationText, targetCompressionRatio);
    }
  }

  /**
   * Fallback extractive summary method
   */
  private createExtractiveSummary(conversationText: string, compressionRatio: number): string {
    const lines = conversationText.split('\n').filter(line => line.trim());
    const targetLines = Math.max(3, Math.round(lines.length * compressionRatio));
    
    // Extract key patterns
    const keyLines = lines.filter(line => 
      line.includes('email') || 
      line.includes('whatsapp') || 
      line.includes('escalate') ||
      line.includes('agenda') ||
      line.includes('session') ||
      line.includes('time') ||
      line.includes('?') ||
      line.includes('help') ||
      line.includes('need')
    );

    // If not enough key lines, add recent user messages
    if (keyLines.length < targetLines) {
      const userMessages = lines.filter(line => line.startsWith('user:'));
      keyLines.push(...userMessages.slice(-Math.max(1, targetLines - keyLines.length)));
    }

    return keyLines.slice(0, targetLines).join('\n') + '\n[Conversation continued with conference assistance]';
  }

  /**
   * Store summary in database
   */
  private async storeSummary(
    conversationId: string,
    result: SummarizationResult,
    totalMessageCount: number
  ): Promise<void> {
    try {
      await storage.createConversationSummary({
        conversationId,
        summary: result.summary,
        messageCount: result.originalMessageCount,
        totalMessageCount,
        originalTokens: result.originalTokens,
        summaryTokens: result.summaryTokens,
        compressionRatio: result.compressionRatio,
      });
    } catch (error) {
      console.error('Failed to store conversation summary:', error);
    }
  }

  /**
   * Get conversation context with summary integration
   */
  async getOptimizedConversationContext(
    conversationId: string,
    recentMessages: Array<{
      role: 'user' | 'assistant';
      content: string;
      timestamp?: Date;
      channel?: string;
    }>,
    maxContextTokens = 4000
  ): Promise<{
    context: Array<{
      role: 'user' | 'assistant' | 'system';
      content: string;
      timestamp?: Date;
      channel?: string;
    }>;
    summaryUsed: boolean;
    tokenEstimate: number;
  }> {
    // Check if we need to use summary
    const recentTokens = tokenManager.estimateTokens(
      recentMessages.map(m => m.content).join(' ')
    );

    if (recentTokens <= maxContextTokens) {
      return {
        context: recentMessages,
        summaryUsed: false,
        tokenEstimate: recentTokens
      };
    }

    // Get latest summary
    const summary = await storage.getConversationSummary(conversationId);
    
    if (!summary) {
      // No summary available, just truncate recent messages
      const truncatedMessages = recentMessages.slice(-10); // Keep last 10 messages
      return {
        context: truncatedMessages,
        summaryUsed: false,
        tokenEstimate: tokenManager.estimateTokens(
          truncatedMessages.map(m => m.content).join(' ')
        )
      };
    }

    // Combine summary with recent messages
    const summaryTokens = tokenManager.estimateTokens(summary.summary);
    const availableForRecent = maxContextTokens - summaryTokens - 100; // 100 token buffer

    // Find how many recent messages we can include
    let includedMessages: typeof recentMessages = [];
    let currentTokens = 0;

    for (let i = recentMessages.length - 1; i >= 0; i--) {
      const messageTokens = tokenManager.estimateTokens(recentMessages[i].content);
      if (currentTokens + messageTokens > availableForRecent) {
        break;
      }
      includedMessages.unshift(recentMessages[i]);
      currentTokens += messageTokens;
    }

    const context = [
      {
        role: 'system' as const,
        content: `[Previous conversation summary: ${summary.summary}]`,
        timestamp: new Date(summary.createdAt),
        channel: 'system'
      },
      ...includedMessages
    ];

    return {
      context,
      summaryUsed: true,
      tokenEstimate: summaryTokens + currentTokens
    };
  }

  /**
   * Trigger summarization check for a conversation
   */
  async checkAndSummarizeIfNeeded(
    conversationId: string,
    currentMessages: Array<{
      role: 'user' | 'assistant';
      content: string;
      timestamp?: Date;
      channel?: string;
    }>
  ): Promise<boolean> {
    const totalTokens = tokenManager.estimateTokens(
      currentMessages.map(m => m.content).join(' ')
    );

    const shouldSummarize = await this.shouldSummarizeConversation(
      conversationId,
      currentMessages.length,
      totalTokens
    );

    if (shouldSummarize) {
      console.log(`🔄 Auto-summarizing conversation ${conversationId}`);
      await this.summarizeConversation(conversationId, currentMessages);
      return true;
    }

    return false;
  }
}

// Export singleton instance
export const conversationSummarizer = new ConversationSummarizer();