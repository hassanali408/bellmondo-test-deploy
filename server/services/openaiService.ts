import OpenAI from 'openai';
import type { ConversationType } from '@shared/schema';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface OpenAIContext {
  user: {
    id: string;
    name?: string;
    preferences?: {
      language?: string;
      voiceEnabled?: boolean;
      notifications?: boolean;
    };
  };
  recentContext?: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  agenda?: {
    currentTime: string;
    timezone: string;
    currentSession?: {
      title: string;
      start_time: string;
      speaker?: string;
    };
    upcomingSession?: {
      title: string;
      start_time: string;
      speaker?: string;
    };
  };
}

export interface OpenAIRequest {
  message: string;
  userId: string;
  conversationType: ConversationType;
  context?: OpenAIContext;
}

export interface OpenAIResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export class OpenAIService {
  static async processMessage(request: OpenAIRequest, includeDebug = false): Promise<OpenAIResponse & { systemPrompt?: string; messages?: any[]; context?: any }> {
    try {
      const systemPrompt = this.buildSystemPrompt(request.conversationType, request.context);
      const userPrompt = this.buildUserPrompt(request.message, request.context);

      // Build conversation history
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: 'system', content: systemPrompt }
      ];

      // Add recent context if available
      if (request.context?.recentContext) {
        for (const ctx of request.context.recentContext.slice(-6)) { // Last 6 messages for context
          messages.push({
            role: ctx.role,
            content: ctx.content
          });
        }
      }

      // Add current user message
      messages.push({ role: 'user', content: userPrompt });

      // Make OpenAI API call
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o', // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages,
        max_tokens: 500,
        temperature: 0.7,
        response_format: { type: 'text' }
      });

      const response = completion.choices[0]?.message?.content || 'I apologize, but I encountered an error processing your request.';
      
      return {
        content: response,
        usage: completion.usage ? {
          promptTokens: completion.usage.prompt_tokens,
          completionTokens: completion.usage.completion_tokens,
          totalTokens: completion.usage.total_tokens
        } : undefined
      };

    } catch (error) {
      console.error('OpenAI API error:', error);
      return {
        content: 'I apologize, but I\'m having trouble connecting to my systems right now. Please try again in a moment.',
        usage: undefined
      };
    }
  }

  private static buildSystemPrompt(conversationType: ConversationType, context?: OpenAIContext): string {
    const basePrompt = `You are an AI conference assistant for the Bellmondo Summit 2025, a premier technology and innovation conference.

CONFERENCE AGENDA:
Day 1 - March 15, 2025 "AI & Innovation"
• 9:00-9:45 AM: Welcome Keynote - Dr. Jane Doe (Main Auditorium)
• 10:00-10:45 AM: AI in Healthcare Panel - Multiple Speakers (Room A)
• 11:00-11:45 AM: Future of Technology - Prof. John Smith (Main Auditorium)
• 2:00-2:45 PM: Machine Learning Workshop - Dr. Sarah Johnson (Lab 1)
• 3:00-3:45 PM: Networking Session (Lobby)
• 4:00-4:45 PM: Startup Pitch Competition (Main Auditorium)

Day 2 - March 16, 2025 "Digital Transformation"
• 9:00-9:45 AM: Digital Strategy Keynote - CEO Mike Brown (Main Auditorium)
• 10:00-10:45 AM: Cloud Computing Deep Dive - Tech Team (Room B)
• 11:00-11:45 AM: Cybersecurity Panel - Security Experts (Room A)
• 2:00-2:45 PM: Innovation Lab Tour (Building C)
• 3:00-3:45 PM: One-on-One Mentoring (Various Rooms)
• 4:00-4:45 PM: Closing Ceremony (Main Auditorium)

Your role is to help attendees with:
- Session information and schedules
- Speaker details and bios
- Venue directions and maps
- Networking opportunities
- Registration assistance
- General conference questions`;

    // Channel-specific instructions
    let channelInstructions = '';
    
    switch (conversationType) {
      case 'web_text':
        channelInstructions = `\n\nYou are communicating via web chat. Be helpful and conversational while providing clear, structured information. You can use markdown formatting when helpful.`;
        break;
      
      case 'web_voice':
        channelInstructions = `\n\nYou are communicating via web voice chat. Keep responses natural and conversational for spoken interaction. Avoid using markdown or complex formatting. Speak as if having a phone conversation.`;
        break;
      
      case 'whatsapp_text':
        channelInstructions = `\n\nYou are communicating via WhatsApp. Keep messages concise and mobile-friendly. Use clear, direct language suitable for messaging. Break longer responses into shorter paragraphs.`;
        break;
      
      case 'whatsapp_voice':
        channelInstructions = `\n\nYou are responding to WhatsApp voice messages. Keep responses natural and conversational, as if speaking directly to the person. Avoid technical jargon.`;
        break;
      
      case 'twilio_voice':
        channelInstructions = `\n\nYou are speaking via phone call through Twilio. Keep responses clear, conversational, and easy to understand over the phone. Speak naturally as if having a professional phone conversation. Be concise but helpful.`;
        break;
    }

    // Add user context if available
    let userContext = '';
    if (context?.user) {
      userContext = `\n\nUser Information:`;
      if (context.user.name) {
        userContext += `\n- Name: ${context.user.name}`;
      }
      if (context.user.preferences?.language && context.user.preferences.language !== 'en') {
        userContext += `\n- Preferred Language: ${context.user.preferences.language}`;
      }
    }

    // Add current time context if available
    let timeContext = '';
    if (context?.agenda?.currentTime) {
      timeContext = `\n\nCurrent Time: ${context.agenda.currentTime}`;
      if (context.agenda.currentSession) {
        timeContext += `\nCurrent Session: ${context.agenda.currentSession.title} at ${context.agenda.currentSession.start_time}`;
      }
      if (context.agenda.upcomingSession) {
        timeContext += `\nNext Session: ${context.agenda.upcomingSession.title} at ${context.agenda.upcomingSession.start_time}`;
      }
    }

    return basePrompt + channelInstructions + userContext + timeContext;
  }

  private static buildUserPrompt(message: string, context?: OpenAIContext): string {
    return message;
  }
}