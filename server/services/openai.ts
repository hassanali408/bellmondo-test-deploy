import OpenAI from "openai";
import { buildSystemPrompt, type ConversationContext } from '../config/ai-prompts';
import { tokenManager } from './tokenManager';
import { conversationSummarizer } from './conversationSummarizer';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key" 
});

// Using the unified ConversationContext from ai-prompts.ts

export class ConferenceAI {
  // Removed static systemPrompt - now using unified buildSystemPrompt from ai-prompts.ts

  async generateResponse(context: ConversationContext, debug = false): Promise<{
    response: string;
    tokensUsed: number;
    shouldSummarize: boolean;
    toolCalls?: any[];
    debug?: {
      systemPrompt: string;
      messages: any[];
      context: any;
      toolCalls?: any[];
      tokenOptimization?: any;
    };
  }> {
    try {
      // Build system prompt
      const systemPrompt = buildSystemPrompt(context);
      
      // Optimize context using token manager
      const optimization = await tokenManager.optimizeContext(context, systemPrompt);
      
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
        {
          role: 'system',
          content: systemPrompt,
        },
        ...optimization.optimizedHistory.map(msg => ({
          role: msg.role,
          content: msg.content,
        } as OpenAI.Chat.ChatCompletionMessageParam)),
      ];

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages,
        temperature: 0.7,
        max_tokens: 500,
        tools: [
          {
            type: "function",
            function: {
              name: "send_email",
              description: "Send conference information via email to the user's registered email address",
              parameters: {
                type: "object",
                properties: {
                  subject: {
                    type: "string",
                    description: "Email subject line"
                  },
                  content: {
                    type: "string", 
                    description: "Email content to send"
                  }
                },
                required: ["subject", "content"]
              }
            }
          },
          {
            type: "function",
            function: {
              name: "send_whatsapp",
              description: "Send conference information via WhatsApp to the user's registered phone number",
              parameters: {
                type: "object",
                properties: {
                  content: {
                    type: "string",
                    description: "WhatsApp message content to send"
                  }
                },
                required: ["content"]
              }
            }
          },
          {
            type: "function",
            function: {
              name: "escalate_to_admin",
              description: "Create a support ticket for admin follow-up. Use this to ensure human oversight for issues requiring authority, complex coordination, technical problems, complaints, or when explicitly requested. You can BOTH provide helpful information AND escalate - they work together.",
              parameters: {
                type: "object",
                properties: {
                  category: {
                    type: "string",
                    enum: ["technical", "agenda", "logistics", "complaint", "general"],
                    description: "Category of the support request"
                  },
                  priority: {
                    type: "string",
                    enum: ["low", "normal", "high", "urgent"],
                    description: "Priority level of the request"
                  },
                  summary: {
                    type: "string",
                    description: "Brief summary of the issue or request"
                  },
                  context: {
                    type: "string",
                    description: "Additional context about the situation, what you tried to help with, or why escalation is needed"
                  }
                },
                required: ["category", "summary"]
              }
            }
          }
        ],
        tool_choice: "auto"
      });

      const message = completion.choices[0]?.message;
      const tokensUsed = completion.usage?.total_tokens || 0;
      
      // Handle tool calls
      let toolCalls: any[] = [];
      if (message?.tool_calls) {
        toolCalls = message.tool_calls.map(call => {
          if (call.type === 'function' && 'function' in call) {
            return {
              id: call.id,
              type: call.type,
              function: {
                name: call.function.name,
                arguments: JSON.parse(call.function.arguments)
              }
            };
          }
          return call;
        });
      }

      // Generate appropriate response based on content and tool calls
      let response = message?.content;
      
      // If no content but there are tool calls, generate a confirmation response
      if (!response && toolCalls.length > 0) {
        const emailCalls = toolCalls.filter(call => call.function?.name === 'send_email');
        const whatsappCalls = toolCalls.filter(call => call.function?.name === 'send_whatsapp');
        
        const confirmations = [];
        if (emailCalls.length > 0) {
          confirmations.push("I'll send that information to your email address");
        }
        if (whatsappCalls.length > 0) {
          confirmations.push("I'll send that information to your WhatsApp");
        }
        
        response = confirmations.length > 0 
          ? confirmations.join(' and ') + '. You should receive it shortly!'
          : "I've processed your request and will handle the necessary actions.";
      }
      
      // Final fallback if still no response
      if (!response) {
        response = "I apologize, but I couldn't generate a response at this time.";
      }
      
      // Check if conversation should be summarized using token manager
      const shouldSummarize = tokenManager.shouldSummarizeConversation(tokensUsed, context.conversationHistory.length);
      
      // Log token usage for analytics
      if (context.userId && typeof context.userId === 'string') {
        try {
          await tokenManager.logTokenUsage(
            context.userId, // Using userId as conversationId for now
            tokensUsed,
            optimization.truncationApplied,
            `turn_${Date.now()}`
          );
        } catch (error) {
          console.error('Failed to log token usage:', error);
        }
      }

      // Auto-summarize conversation if needed (async, don't block response)
      if (shouldSummarize && context.userId && context.conversationHistory.length > 10) {
        // Run summarization in background
        setImmediate(async () => {
          try {
            await conversationSummarizer.checkAndSummarizeIfNeeded(
              context.userId, // Using userId as conversationId
              context.conversationHistory
            );
          } catch (error) {
            console.error('Background summarization failed:', error);
          }
        });
      }

      const result: any = {
        response,
        tokensUsed,
        shouldSummarize,
        toolCalls,
      };

      if (debug) {
        result.debug = {
          systemPrompt: systemPrompt,
          messages: messages,
          toolCalls: toolCalls,
          tokenOptimization: {
            messagesIncluded: optimization.messagesIncluded,
            messagesDropped: optimization.messagesDropped,
            truncationApplied: optimization.truncationApplied,
            tokenEstimate: optimization.tokenEstimate
          },
          context: {
            userId: context.userId,
            channel: context.channel,
            conversationHistoryLength: context.conversationHistory.length,
          },
        };
      }

      return result;
    } catch (error) {
      console.error('OpenAI API error details:', {
        message: (error as any).message,
        code: (error as any).code,
        type: (error as any).type,
        status: (error as any).status,
        error: error
      });
      const result: any = {
        response: "I'm experiencing technical difficulties. Please try again or contact conference staff for assistance.",
        tokensUsed: 0,
        shouldSummarize: false,
      };

      if (debug) {
        result.debug = {
          error: (error as any).message,
          errorCode: (error as any).code,
          errorType: (error as any).type,
          systemPrompt: buildSystemPrompt(context),
          context: context,
        };
      }

      return result;
    }
  }

  async generateConversationSummary(messages: Array<{ role: string; content: string; timestamp: Date }>): Promise<string> {
    try {
      const conversationText = messages
        .map(msg => `${msg.role}: ${msg.content}`)
        .join('\n');

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: 'system',
            content: 'Summarize this conference assistant conversation, preserving key questions, answers, and any unresolved issues. Be concise but comprehensive.',
          },
          {
            role: 'user',
            content: conversationText,
          },
        ],
        temperature: 0.3,
        max_tokens: 200,
      });

      return completion.choices[0]?.message?.content || "Unable to generate summary.";
    } catch (error) {
      console.error('Summary generation error:', error);
      return "Summary generation failed.";
    }
  }

  async transcribeAudio(audioBuffer: Buffer): Promise<{ text: string; confidence: number }> {
    try {
      // Convert buffer to file-like object for OpenAI
      const file = new File([audioBuffer], 'audio.wav', { type: 'audio/wav' });
      
      const transcription = await openai.audio.transcriptions.create({
        file: file,
        model: 'whisper-1',
        response_format: 'verbose_json',
      });

      return {
        text: transcription.text,
        confidence: transcription.segments?.[0]?.avg_logprob ? Math.exp(transcription.segments[0].avg_logprob) : 0.9,
      };
    } catch (error) {
      console.error('Audio transcription error:', error);
      return {
        text: "Unable to transcribe audio",
        confidence: 0,
      };
    }
  }

  // Removed private buildSystemPrompt method - now using unified buildSystemPrompt from ai-prompts.ts
}

export const conferenceAI = new ConferenceAI();
