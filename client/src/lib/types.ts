// Shared types for the application
export interface User {
  id: string;
  uuid: string;
  name?: string;
  email?: string;
  phone?: string;
  preferences?: {
    notifications?: boolean;
    voiceEnabled?: boolean;
    language?: string;
  };
}

export interface Conversation {
  id: string;
  userId: string;
  channel: 'web' | 'voice' | 'whatsapp' | 'twilio';
  status: 'active' | 'completed' | 'failed';
  startedAt: string;
  endedAt?: string;
  metadata?: {
    sessionId?: string;
    phoneNumber?: string;
    twilioSid?: string;
  };
}

export interface Message {
  id: string;
  conversationId: string;
  direction: 'inbound' | 'outbound';
  content: string;
  channel: string;
  timestamp: string;
  tokenUsage?: number;
  metadata?: {
    audioUrl?: string;
    transcriptConfidence?: number;
    summaryApplied?: boolean;
  };
}

export interface AgendaDay {
  id: string;
  date: string;
  theme?: string;
  dayNumber: number;
}

export interface AgendaSession {
  id: string;
  dayId: string;
  title: string;
  speaker?: string;
  startTime: string;
  endTime: string;
  location?: string;
  capacity?: number;
  registrationRequired?: boolean;
  description?: string;
}

export interface DashboardMetrics {
  activeConversations: number;
  registeredUsers: number;
  avgResponseTime: string;
  systemUptime: string;
}

export interface ChannelStatus {
  channel: string;
  status: 'operational' | 'high-latency' | 'degraded' | 'offline';
  sessions: number;
}

export interface TokenUsageStats {
  todayUsage: string;
  maxTokens: string;
  summariesGenerated: number;
  byChannel: {
    webChat: number;
    whatsapp: number;
    voice: number;
  };
}

export interface AdminUser {
  id: string;
  username: string;
  role: 'admin' | 'viewer';
  lastLogin?: string;
}

export interface AllowlistEmail {
  id: string;
  email: string;
  domain?: string;
  createdAt: string;
}

export interface AllowlistPhone {
  id: string;
  phone: string;
  prefix?: string;
  createdAt: string;
}

export interface TestResult {
  success: boolean;
  latency: number;
  tokens: number;
  response: string;
  timestamp: string;
}
