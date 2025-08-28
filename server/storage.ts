import { 
  users, conversations, messages, agendaDays, agendaSessions, 
  feedback, allowlistEmails, allowlistPhones, adminUsers, systemLogs, tokenUsage, conversationSummaries,
  type User, type InsertUser, type Conversation, type InsertConversation,
  type Message, type InsertMessage, type AgendaDay, type AgendaSession,
  type AllowlistEmail, type AllowlistPhone, type AdminUser, type SystemLog
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, sql, count } from "drizzle-orm";
import { uuid } from "drizzle-orm/pg-core";
import { DataEncryption } from "./encryption";

// Initialize encryption service
const encryption = new DataEncryption();

// Safe user type without sensitive fields
interface SafeUser {
  id: string;
  uuid: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  isTestUser: boolean | null;
  emailVerified: boolean | null;
  phoneVerified: boolean | null;
  preferences: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUuid(uuid: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<SafeUser | undefined>;
  getUserByPhone(phone: string): Promise<SafeUser | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  updateUserPreferences(uuid: string, preferences: any): Promise<User>;
  
  // Password management
  incrementFailedAttempts(userId: string): Promise<void>;
  resetFailedAttempts(userId: string): Promise<void>;
  lockAccount(userId: string, lockedUntil: Date): Promise<void>;
  updatePassword(userId: string, passwordHash: string, passwordSet: boolean): Promise<void>;
  
  // Conversations
  getConversation(id: string): Promise<Conversation | undefined>;
  getConversationsByUser(userId: string): Promise<Conversation[]>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  updateConversationStatus(id: string, status: string): Promise<void>;
  
  // Messages
  getMessagesByConversation(conversationId: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  
  // Agenda
  getAgendaDays(): Promise<AgendaDay[]>;
  getAgendaSessions(dayId?: string): Promise<AgendaSession[]>;
  getCurrentSessions(): Promise<AgendaSession[]>;
  getAgendaDayByDate(date: string): Promise<AgendaDay | undefined>;
  getAgendaSessionsByDayId(dayId: string): Promise<AgendaSession[]>;
  getNextUpcomingSession(): Promise<AgendaSession | undefined>;
  getAgendaSessionById(sessionId: string): Promise<AgendaSession | undefined>;
  searchAgendaSessions(searchTerm: string): Promise<AgendaSession[]>;
  
  // Allow lists
  checkEmailAllowed(email: string): Promise<boolean>;
  checkPhoneAllowed(phone: string): Promise<boolean>;
  getAllowlistEmails(): Promise<AllowlistEmail[]>;
  getAllowlistPhones(): Promise<AllowlistPhone[]>;
  addAllowlistEmail(email: string, domain?: string): Promise<AllowlistEmail>;
  addAllowlistPhone(phone: string, prefix?: string): Promise<AllowlistPhone>;
  
  // Admin
  getAdminByUsername(username: string): Promise<AdminUser | undefined>;
  
  // Analytics
  getDashboardMetrics(): Promise<{
    activeConversations: number;
    registeredUsers: number;
    avgResponseTime: string;
    systemUptime: string;
  }>;
  
  getRecentConversations(limit?: number): Promise<any[]>;
  getRecentConversationContext(userId: string, limit?: number): Promise<Array<{role: 'user' | 'assistant', content: string}>>;
  getChannelStatus(): Promise<any[]>;
  getTokenUsageStats(): Promise<any>;
  
  // Logging
  logActivity(level: string, message: string, metadata?: any): Promise<void>;
  
   // Token usage tracking
   logTokenUsage(data: {
    conversationId: string;
    turnId: string;
    usedTokens: number;
    maxTokens: number;
    truncationApplied: boolean;
  }): Promise<void>;

  // Conversation summaries
  getConversationSummary(conversationId: string): Promise<any | undefined>;
  createConversationSummary(summary: {
    conversationId: string;
    summary: string;
    messageCount: number;
    totalMessageCount: number;
    originalTokens: number;
    summaryTokens: number;
    compressionRatio: number;
  }): Promise<any>;
  updateConversationSummary(conversationId: string, updates: {
    summary: string;
    messageCount: number;
    totalMessageCount: number;
    originalTokens: number;
    summaryTokens: number;
    compressionRatio: number;
  }): Promise<any>;

}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select({
      id: users.id,
      uuid: users.uuid,
      name: users.name,
      email: users.email,
      phone: users.phone,
      isTestUser: users.isTestUser,
      emailVerified: users.emailVerified,
      phoneVerified: users.phoneVerified,
      preferences: users.preferences,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      passwordHash: users.passwordHash,
      passwordSet: users.passwordSet,
      requirePassword: users.requirePassword,
      failedAttempts: users.failedAttempts,
      lockedUntil: users.lockedUntil
    }).from(users).where(eq(users.id, id));
    
    if (!user) return undefined;
    
    // Decrypt PII data if it's encrypted
    const decryptedData = encryption.decryptPII({
      email: user.email,
      phone: user.phone,
      name: user.name
    });
    
    return {
      ...user,
      name: decryptedData.name || user.name,
      email: decryptedData.email || user.email,
      phone: decryptedData.phone || user.phone
    };
  }

  async getUserByUuid(uuid: string): Promise<User | undefined> {
    const [user] = await db.select({
      id: users.id,
      uuid: users.uuid,
      name: users.name,
      email: users.email,
      phone: users.phone,
      isTestUser: users.isTestUser,
      emailVerified: users.emailVerified,
      phoneVerified: users.phoneVerified,
      preferences: users.preferences,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      passwordHash: users.passwordHash,
      passwordSet: users.passwordSet,
      requirePassword: users.requirePassword,
      failedAttempts: users.failedAttempts,
      lockedUntil: users.lockedUntil
    }).from(users).where(eq(users.uuid, uuid));
    
    if (!user) return undefined;
    
    // Decrypt PII data if it's encrypted
    const decryptedData = encryption.decryptPII({
      email: user.email,
      phone: user.phone,
      name: user.name
    });
    
    return {
      ...user,
      name: decryptedData.name || user.name,
      email: decryptedData.email || user.email,
      phone: decryptedData.phone || user.phone
    };
  }

  async getUserByEmail(email: string): Promise<SafeUser | undefined> {
    const [user] = await db.select({
      id: users.id,
      uuid: users.uuid,
      name: users.name,
      email: users.email,
      phone: users.phone,
      isTestUser: users.isTestUser,
      emailVerified: users.emailVerified,
      phoneVerified: users.phoneVerified,
      preferences: users.preferences,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt
    }).from(users).where(eq(users.email, email));
    
    if (!user) return undefined;
    
    // Decrypt PII data if it's encrypted
    const decryptedData = encryption.decryptPII({
      email: user.email,
      phone: user.phone,
      name: user.name
    });
    
    return {
      ...user,
      name: decryptedData.name || user.name,
      email: decryptedData.email || user.email,
      phone: decryptedData.phone || user.phone
    };
  }

  async getUserByPhone(phone: string): Promise<SafeUser | undefined> {
    const [user] = await db.select({
      id: users.id,
      uuid: users.uuid,
      name: users.name,
      email: users.email,
      phone: users.phone,
      isTestUser: users.isTestUser,
      emailVerified: users.emailVerified,
      phoneVerified: users.phoneVerified,
      preferences: users.preferences,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt
    }).from(users).where(eq(users.phone, phone));
    
    if (!user) return undefined;
    
    // Decrypt PII data if it's encrypted
    const decryptedData = encryption.decryptPII({
      email: user.email,
      phone: user.phone,
      name: user.name
    });
    
    return {
      ...user,
      name: decryptedData.name || user.name,
      email: decryptedData.email || user.email,
      phone: decryptedData.phone || user.phone
    };
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Encrypt PII data before storing
    const encryptedData = encryption.encryptPII({
      email: insertUser.email || undefined,
      phone: insertUser.phone || undefined,
      name: insertUser.name || undefined
    });

    // Create user with encrypted data
    const [user] = await db
      .insert(users)
      .values({
        ...insertUser,
        // Store encrypted data in the same fields (for now, keeping backward compatibility)
        name: insertUser.name ? (encryptedData.name as string) : insertUser.name,
        email: insertUser.email ? (encryptedData.email as string) : insertUser.email,
        phone: insertUser.phone ? (encryptedData.phone as string) : insertUser.phone
      })
      .returning();
    
    // Return user with decrypted PII data for immediate use
    return {
      ...user,
      name: insertUser.name || null, // Return original decrypted name
      email: insertUser.email || null, // Return original decrypted email
      phone: insertUser.phone || null  // Return original decrypted phone
    };
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const [result] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return result;
  }

  async updateUserPreferences(uuid: string, preferences: {
    notifications?: boolean;
    voiceEnabled?: boolean;
    language?: string;
    voiceModel?: 'openai' | 'elevenlabs';
  }): Promise<User> {
    // Ensure preferences is not null/undefined
    const safePreferences = preferences || {};
    
    // First get the user by UUID to get the primary key ID
    const user = await this.getUserByUuid(uuid);
    if (!user) {
      throw new Error(`User not found with UUID: ${uuid}`);
    }
    
    const [result] = await db
      .update(users)
      .set({ 
        preferences: safePreferences, 
        updatedAt: new Date() 
      })
      .where(eq(users.id, user.id))
      .returning();
    
    if (!result) {
      throw new Error(`Failed to update user preferences for user ${uuid}`);
    }
    
    return result;
  }
  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation || undefined;
  }

  async getConversationsByUser(userId: string): Promise<Conversation[]> {
    return await db.select().from(conversations).where(eq(conversations.userId, userId)).orderBy(desc(conversations.startedAt));
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const [newConversation] = await db
      .insert(conversations)
      .values([conversation])
      .returning();
    return newConversation;
  }

  async updateConversationStatus(id: string, status: string): Promise<void> {
    await db
      .update(conversations)
      .set({ status, endedAt: status === 'completed' ? new Date() : undefined })
      .where(eq(conversations.id, id));
  }

  async updateConversation(id: string, updates: { status?: string; endedAt?: Date }): Promise<void> {
    await db
      .update(conversations)
      .set(updates)
      .where(eq(conversations.id, id));
  }

  async getConversationByElevenLabsId(elevenLabsConversationId: string): Promise<Conversation | undefined> {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.elevenLabsConversationId, elevenLabsConversationId));
    return conversation;
  }

  async getMessageByElevenLabsId(elevenLabsMessageId: string): Promise<Message | undefined> {
    const [message] = await db
      .select()
      .from(messages)
      .where(eq(messages.elevenLabsMessageId, elevenLabsMessageId));
    return message;
  }
  async getMessagesByConversation(conversationId: string): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.timestamp);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db
      .insert(messages)
      .values([message])
      .returning();
    return newMessage;
  }

  async getAgendaDays(): Promise<AgendaDay[]> {
    return await db.select().from(agendaDays).orderBy(agendaDays.dayNumber);
  }

  async getAgendaSessions(dayId?: string): Promise<AgendaSession[]> {
    const query = db.select().from(agendaSessions);
    if (dayId) {
      return await query.where(eq(agendaSessions.dayId, dayId)).orderBy(agendaSessions.startTime);
    }
    return await query.orderBy(agendaSessions.startTime);
  }

  async getCurrentSessions(): Promise<AgendaSession[]> {
    const now = new Date();
    const today = now.toISOString().split('T')[0]; // YYYY-MM-DD format
    
    const results = await db.select({
      id: agendaSessions.id,
      dayId: agendaSessions.dayId,
      title: agendaSessions.title,
      description: agendaSessions.description,
      startTime: agendaSessions.startTime,
      endTime: agendaSessions.endTime,
      speaker: agendaSessions.speaker,
      location: agendaSessions.location,
      sessionType: agendaSessions.sessionType,
      capacity: agendaSessions.capacity,
      registrationRequired: agendaSessions.registrationRequired,
      createdAt: agendaSessions.createdAt,
    })
      .from(agendaSessions)
      .innerJoin(agendaDays, eq(agendaSessions.dayId, agendaDays.id))
      .where(eq(agendaDays.date, today))
      .orderBy(agendaSessions.startTime);
    
    return results;
  }

  async getAgendaDayByDate(date: string): Promise<AgendaDay | undefined> {
    const [day] = await db.select().from(agendaDays).where(eq(agendaDays.date, date));
    return day || undefined;
  }

  async getAgendaSessionsByDayId(dayId: string): Promise<AgendaSession[]> {
    return await db.select().from(agendaSessions)
      .where(eq(agendaSessions.dayId, dayId))
      .orderBy(agendaSessions.startTime);
  }

  async getNextUpcomingSession(): Promise<AgendaSession | undefined> {
    const now = new Date();
    const [nextSession] = await db.select().from(agendaSessions)
      .where(sql`${agendaSessions.startTime} > ${now}`)
      .orderBy(agendaSessions.startTime)
      .limit(1);
    return nextSession || undefined;
  }

  async getAgendaSessionById(sessionId: string): Promise<AgendaSession | undefined> {
    const [session] = await db.select().from(agendaSessions)
      .where(eq(agendaSessions.id, sessionId));
    return session || undefined;
  }

  async searchAgendaSessions(searchTerm: string): Promise<AgendaSession[]> {
    const searchPattern = `%${searchTerm.toLowerCase()}%`;
    
    const results = await db.select({
      id: agendaSessions.id,
      dayId: agendaSessions.dayId,
      title: agendaSessions.title,
      description: agendaSessions.description,
      startTime: agendaSessions.startTime,
      endTime: agendaSessions.endTime,
      speaker: agendaSessions.speaker,
      location: agendaSessions.location,
      sessionType: agendaSessions.sessionType,
      capacity: agendaSessions.capacity,
      registrationRequired: agendaSessions.registrationRequired,
      createdAt: agendaSessions.createdAt,
      day: {
        theme: agendaDays.theme
      }
    })
      .from(agendaSessions)
      .innerJoin(agendaDays, eq(agendaSessions.dayId, agendaDays.id))
      .where(or(
        sql`LOWER(${agendaSessions.title}) LIKE ${searchPattern}`,
        sql`LOWER(${agendaSessions.description}) LIKE ${searchPattern}`,
        sql`LOWER(${agendaSessions.speaker}) LIKE ${searchPattern}`,
        sql`LOWER(${agendaSessions.sessionType}) LIKE ${searchPattern}`,
        sql`LOWER(${agendaDays.theme}) LIKE ${searchPattern}`
      ))
      .orderBy(agendaSessions.startTime);
    
    return results;
  }

  async checkEmailAllowed(email: string): Promise<boolean> {
    const domain = email.split('@')[1];
    console.log('🔍 Checking email allowlist for:', { email, domain });
    
    const [result] = await db.select()
      .from(allowlistEmails)
      .where(or(
        eq(allowlistEmails.email, email),
        eq(allowlistEmails.domain, domain) // Fixed: removed @ prefix since domain is stored without it
      ));
    
    console.log('✅ Allowlist result:', result ? 'ALLOWED' : 'DENIED');
    return !!result;
  }

  async checkPhoneAllowed(phone: string): Promise<boolean> {
    const [exactMatch] = await db.select()
      .from(allowlistPhones)
      .where(eq(allowlistPhones.phone, phone));
    
    if (exactMatch) return true;
    
    // Check prefix matches
    const prefixes = await db.select()
      .from(allowlistPhones)
      .where(sql`${allowlistPhones.prefix} IS NOT NULL`);
    
    return prefixes.some(p => p.prefix && phone.startsWith(p.prefix));
  }

  async getAllowlistEmails(): Promise<AllowlistEmail[]> {
    return await db.select().from(allowlistEmails).orderBy(desc(allowlistEmails.createdAt));
  }

  async getAllowlistPhones(): Promise<AllowlistPhone[]> {
    return await db.select().from(allowlistPhones).orderBy(desc(allowlistPhones.createdAt));
  }

  async addAllowlistEmail(email: string, domain?: string): Promise<AllowlistEmail> {
    const [result] = await db
      .insert(allowlistEmails)
      .values([{ email, domain }])
      .returning();
    return result;
  }

  async addAllowlistPhone(phone: string, prefix?: string): Promise<AllowlistPhone> {
    const [result] = await db
      .insert(allowlistPhones)
      .values([{ phone, prefix }])
      .returning();
    return result;
  }

  async getAdminByUsername(username: string): Promise<AdminUser | undefined> {
    const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.username, username));
    return admin || undefined;
  }

  async getAllAdminUsers(): Promise<AdminUser[]> {
    return await db.select().from(adminUsers).orderBy(desc(adminUsers.createdAt));
  }

  async createAdminUser(username: string, hashedPassword: string, role: string = 'viewer', email?: string, phone?: string): Promise<AdminUser> {
    const [admin] = await db
      .insert(adminUsers)
      .values({ 
        username, 
        password: hashedPassword, 
        role,
        email,
        phone,
        notificationPreferences: { email: !!email, whatsapp: !!phone, dashboard: true, supportTickets: true }
      })
      .returning();
    return admin;
  }

  async updateAdminUser(id: string, updates: Partial<{ username: string; password: string; role: string; email: string; phone: string; notificationPreferences: any }>): Promise<AdminUser> {
    const [admin] = await db
      .update(adminUsers)
      .set(updates)
      .where(eq(adminUsers.id, id))
      .returning();
    return admin;
  }

  async deleteAdminUser(id: string): Promise<void> {
    await db.delete(adminUsers).where(eq(adminUsers.id, id));
  }

  async incrementFailedAttempts(userId: string): Promise<void> {
    await db.update(users).set({ failedAttempts: sql`${users.failedAttempts} + 1` }).where(eq(users.id, userId));
  }

  async resetFailedAttempts(userId: string): Promise<void> {
    await db.update(users).set({ failedAttempts: 0 }).where(eq(users.id, userId));
  }

  async lockAccount(userId: string, lockedUntil: Date): Promise<void> {
    await db.update(users).set({ lockedUntil, failedAttempts: 0 }).where(eq(users.id, userId));
  }

  async updatePassword(userId: string, passwordHash: string, passwordSet: boolean): Promise<void> {
    await db.update(users).set({ passwordHash, passwordSet, updatedAt: new Date() }).where(eq(users.id, userId));
  }

  async updateUserPII(uuid: string, updates: {
    email?: string;
    phone?: string;
    name?: string;
  }): Promise<User> {
    const user = await this.getUserByUuid(uuid);
    if (!user) {
      throw new Error(`User not found with UUID: ${uuid}`);
    }

    const encryptedData = encryption.encryptPII({
      email: updates.email || undefined,
      phone: updates.phone || undefined,
      name: updates.name || undefined
    });

    const [result] = await db
      .update(users)
      .set({
        name: updates.name ? String(encryptedData.name) : user.name,
        email: updates.email ? String(encryptedData.email) : user.email,
        phone: updates.phone ? String(encryptedData.phone) : user.phone,
        updatedAt: new Date()
      })
      .where(eq(users.id, user.id))
      .returning();

    if (!result) {
      throw new Error(`Failed to update user PII for user ${uuid}`);
    }

    return result;
  }

  async getDashboardMetrics(): Promise<{
    activeConversations: number;
    registeredUsers: number;
    avgResponseTime: string;
    systemUptime: string;
  }> {
    const [activeConversationsResult] = await db
      .select({ count: count() })
      .from(conversations)
      .where(eq(conversations.status, 'active'));

    const [registeredUsersResult] = await db
      .select({ count: count() })
      .from(users);

    // Calculate average response time from recent messages
    const recentMessages = await db
      .select({
        timestamp: messages.timestamp,
        direction: messages.direction
      })
      .from(messages)
      .orderBy(desc(messages.timestamp))
      .limit(200);

    let totalResponseTime = 0;
    let responseCount = 0;
    
    for (let i = 0; i < recentMessages.length - 1; i++) {
      if (recentMessages[i].direction === 'outbound' && 
          recentMessages[i + 1].direction === 'inbound') {
        const responseTime = new Date(recentMessages[i].timestamp).getTime() - 
                           new Date(recentMessages[i + 1].timestamp).getTime();
        if (responseTime > 0 && responseTime < 30000) { // Filter out unrealistic times
          totalResponseTime += responseTime;
          responseCount++;
        }
      }
    }

    const avgResponseTime = responseCount > 0 
      ? `${Math.round(totalResponseTime / responseCount)}ms`
      : '0ms';

    // Calculate uptime based on system logs
    const [recentErrorsResult] = await db
      .select({ count: count() })
      .from(systemLogs)
      .where(
        and(
          eq(systemLogs.level, 'error'),
          sql`${systemLogs.createdAt} > NOW() - INTERVAL '24 hours'`
        )
      );

    const [totalLogsResult] = await db
      .select({ count: count() })
      .from(systemLogs)
      .where(sql`${systemLogs.createdAt} > NOW() - INTERVAL '24 hours'`);

    const uptimePercentage = totalLogsResult?.count > 0 
      ? ((totalLogsResult.count - (recentErrorsResult?.count || 0)) / totalLogsResult.count * 100).toFixed(2)
      : '100.00';

    return {
      activeConversations: activeConversationsResult.count,
      registeredUsers: registeredUsersResult.count,
      avgResponseTime,
      systemUptime: `${uptimePercentage}%`,
    };
  }

  async getRecentConversations(limit = 10): Promise<any[]> {
    const results = await db
      .select({
        id: conversations.id,
        userId: conversations.userId, // Add this field that frontend expects
        userEmail: users.email,
        userPhone: users.phone,
        userName: users.name,
        channel: conversations.channel,
        status: conversations.status,
        startedAt: conversations.startedAt,
        lastMessage: sql<string>`(
          SELECT content FROM ${messages} 
          WHERE ${messages.conversationId} = ${conversations.id} 
          ORDER BY ${messages.timestamp} DESC 
          LIMIT 1
        )`
      })
      .from(conversations)
      .innerJoin(users, eq(conversations.userId, users.uuid)) // Fix: use users.uuid instead of users.id
      .orderBy(desc(conversations.startedAt))
      .limit(limit);

    // Decrypt PII data for each conversation
    return results.map(result => {
      const decryptedData = encryption.decryptPII({
        email: result.userEmail,
        phone: result.userPhone,
        name: result.userName
      });

      return {
        ...result,
        userEmail: decryptedData.email || result.userEmail,
        userPhone: decryptedData.phone || result.userPhone,
        userName: decryptedData.name || result.userName
      };
    });
  }

  async getRecentConversationContext(userId: string, limit: number = 5): Promise<Array<{role: 'user' | 'assistant', content: string}>> {
    const recentMessages = await db
      .select({
        direction: messages.direction,
        content: messages.content,
        timestamp: messages.timestamp
      })
      .from(messages)
      .leftJoin(conversations, eq(messages.conversationId, conversations.id))
      .where(eq(conversations.userId, userId))
      .orderBy(desc(messages.timestamp))
      .limit(limit * 2); // Get more messages to ensure we have complete exchanges
    
    return recentMessages.map(msg => ({
      role: msg.direction === 'inbound' ? 'user' as const : 'assistant' as const,
      content: msg.content
    })).reverse(); // Reverse to get chronological order
  }

  async getChannelStatus(): Promise<any[]> {
    const channelCounts = await db
      .select({
        channel: conversations.channel,
        sessions: count()
      })
      .from(conversations)
      .where(eq(conversations.status, 'active'))
      .groupBy(conversations.channel);

    // Map database channels to display names and determine status
    const channelMap = {
      'web_text': { name: 'Web Chat', icon: 'fas fa-comments', iconBg: 'bg-blue-100', iconColor: 'text-blue-600' },
      'web_voice': { name: 'Web Voice', icon: 'fas fa-microphone', iconBg: 'bg-purple-100', iconColor: 'text-purple-600' },
      'whatsapp_text': { name: 'WhatsApp', icon: 'fab fa-whatsapp', iconBg: 'bg-green-100', iconColor: 'text-green-600' },
      'whatsapp_voice': { name: 'WhatsApp Voice', icon: 'fab fa-whatsapp', iconBg: 'bg-green-100', iconColor: 'text-green-600' },
      'twilio_voice': { name: 'Twilio Voice', icon: 'fas fa-phone', iconBg: 'bg-indigo-100', iconColor: 'text-indigo-600' }
    };

    // Check system health for each channel based on recent errors
    const recentErrors = await db
      .select({
        level: systemLogs.level,
        message: systemLogs.message
      })
      .from(systemLogs)
      .where(
        and(
          eq(systemLogs.level, 'error'),
          sql`${systemLogs.createdAt} > NOW() - INTERVAL '1 hour'`
        )
      );

    const results = [];
    for (const [channelKey, channelInfo] of Object.entries(channelMap)) {
      const channelData = channelCounts.find(c => c.channel === channelKey);
      const sessions = channelData?.sessions || 0;
      
      // Determine status based on recent errors and session count
      let status = 'operational';
      const channelErrors = recentErrors.filter(e => 
        e.message.toLowerCase().includes(channelInfo.name.toLowerCase())
      );
      
      if (channelErrors.length > 5) {
        status = 'offline';
      } else if (channelErrors.length > 2) {
        status = 'degraded';
      } else if (sessions > 50) {
        status = 'high-latency'; // High load might cause latency
      }

      results.push({
        channel: channelInfo.name,
        status,
        sessions,
        ...channelInfo
      });
    }

    return results;
  }

  async getTokenUsageStats(): Promise<any> {
    // Get today's token usage from messages
    const [todayUsageResult] = await db
      .select({
        totalTokens: sql<number>`SUM(COALESCE(${messages.tokenUsage}, 0))`
      })
      .from(messages)
      .where(sql`DATE(${messages.timestamp}) = CURRENT_DATE`);

    const todayUsage = todayUsageResult?.totalTokens || 0;

    // Get conversation summaries count
    const [summariesResult] = await db
      .select({ count: count() })
      .from(conversationSummaries)
      .where(sql`DATE(${conversationSummaries.createdAt}) = CURRENT_DATE`);

    // Get token usage by channel for today
    const channelUsage = await db
      .select({
        channel: messages.channel,
        tokens: sql<number>`SUM(COALESCE(${messages.tokenUsage}, 0))`
      })
      .from(messages)
      .where(sql`DATE(${messages.timestamp}) = CURRENT_DATE`)
      .groupBy(messages.channel);

    // Calculate percentages by channel
    const channelPercentages: Record<string, number> = {};
    const totalChannelTokens = channelUsage.reduce((sum, c) => sum + (c.tokens || 0), 0);
    
    channelUsage.forEach(c => {
      const percentage = totalChannelTokens > 0 ? Math.round((c.tokens || 0) / totalChannelTokens * 100) : 0;
      if (c.channel === 'web_text') channelPercentages.webChat = percentage;
      else if (c.channel.includes('whatsapp')) channelPercentages.whatsapp = (channelPercentages.whatsapp || 0) + percentage;
      else if (c.channel.includes('voice')) channelPercentages.voice = (channelPercentages.voice || 0) + percentage;
    });

    // Set a reasonable daily limit (adjust as needed)
    const maxTokens = 1000000; // 1M tokens per day
    const usagePercentage = Math.min(Math.round(todayUsage / maxTokens * 100), 100);

    return {
      todayUsage: todayUsage.toLocaleString(),
      maxTokens: maxTokens.toLocaleString(),
      usagePercentage,
      summariesGenerated: summariesResult?.count || 0,
      byChannel: {
        webChat: channelPercentages.webChat || 0,
        whatsapp: channelPercentages.whatsapp || 0,
        voice: channelPercentages.voice || 0,
      },
    };
  }

  async getRecentActivityFeed(limit: number = 20): Promise<any[]> {
    const activities = await db
      .select({
        id: systemLogs.id,
        level: systemLogs.level,
        message: systemLogs.message,
        createdAt: systemLogs.createdAt
      })
      .from(systemLogs)
      .orderBy(desc(systemLogs.createdAt))
      .limit(limit);

    return activities;
  }

  // Allowlist management (duplicate methods removed)

  async removeAllowlistEmail(emailId: string): Promise<void> {
    await db.delete(allowlistEmails).where(eq(allowlistEmails.id, emailId));
  }

  async removeAllowlistPhone(phoneId: string): Promise<void> {
    await db.delete(allowlistPhones).where(eq(allowlistPhones.id, phoneId));
  }

  // Extended user management
  async getUsersWithStats(searchQuery?: string, sortBy?: string): Promise<any[]> {
    const query = db
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        name: users.name,
        registeredAt: users.createdAt,
        preferences: users.preferences,
        conversationCount: sql<number>`COUNT(${conversations.id})`,
        lastActivity: sql<string>`MAX(${conversations.startedAt})`
      })
      .from(users)
      .leftJoin(conversations, eq(users.id, conversations.userId))
      .groupBy(users.id);

    const results = await query;
    
    // Decrypt PII data for each user
    return results.map(result => {
      const decryptedData = encryption.decryptPII({
        email: result.email,
        phone: result.phone,
        name: result.name
      });

      return {
        ...result,
        email: decryptedData.email || result.email,
        phone: decryptedData.phone || result.phone,
        name: decryptedData.name || result.name
      };
    });
  }



  // Extended conversation management
  async getConversationsWithMessages(status?: string, channel?: string, search?: string): Promise<any[]> {
    let query = db
      .select({
        id: conversations.id,
        userId: conversations.userId,
        userEmail: users.email,
        userPhone: users.phone,
        userName: users.name,
        channel: conversations.channel,
        status: conversations.status,
        startedAt: conversations.startedAt,
        lastMessage: sql<string>`(
          SELECT content FROM ${messages} 
          WHERE ${messages.conversationId} = ${conversations.id} 
          ORDER BY ${messages.timestamp} DESC 
          LIMIT 1
        )`
      })
      .from(conversations)
      .leftJoin(users, eq(conversations.userId, users.id));

    const results = await query.orderBy(desc(conversations.startedAt));
    
    // Decrypt PII data for each conversation
    return results.map(result => {
      const decryptedData = encryption.decryptPII({
        email: result.userEmail,
        phone: result.userPhone,
        name: result.userName
      });

      return {
        ...result,
        userEmail: decryptedData.email || result.userEmail,
        userPhone: decryptedData.phone || result.userPhone,
        userName: decryptedData.name || result.userName
      };
    });
  }

  async getConversationDetails(conversationId: string): Promise<any> {
    const [conversation] = await db
      .select({
        id: conversations.id,
        userId: conversations.userId,
        userEmail: users.email,
        userPhone: users.phone,
        userName: users.name,
        channel: conversations.channel,
        status: conversations.status,
        startedAt: conversations.startedAt
      })
      .from(conversations)
      .leftJoin(users, eq(conversations.userId, users.id))
      .where(eq(conversations.id, conversationId));

    if (!conversation) return null;

    // Decrypt PII data
    const decryptedData = encryption.decryptPII({
      email: conversation.userEmail,
      phone: conversation.userPhone,
      name: conversation.userName
    });

    const conversationMessages = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.timestamp);

    return {
      ...conversation,
      userEmail: decryptedData.email || conversation.userEmail,
      userPhone: decryptedData.phone || conversation.userPhone,
      userName: decryptedData.name || conversation.userName,
      messages: conversationMessages
    };
  }

  // Agenda management methods removed to avoid duplicates

  async createAgendaDay(dayData: any): Promise<any> {
    const [result] = await db
      .insert(agendaDays)
      .values([dayData])
      .returning();
    return result;
  }

  async updateAgendaDay(dayId: string, updates: any): Promise<any> {
    const [result] = await db
      .update(agendaDays)
      .set(updates)
      .where(eq(agendaDays.id, dayId))
      .returning();
    return result;
  }

  async deleteAgendaDay(dayId: string): Promise<void> {
    await db.delete(agendaSessions).where(eq(agendaSessions.dayId, dayId));
    await db.delete(agendaDays).where(eq(agendaDays.id, dayId));
  }



  async createAgendaSession(sessionData: any): Promise<any> {
    const [result] = await db
      .insert(agendaSessions)
      .values([sessionData])
      .returning();
    return result;
  }

  async updateAgendaSession(sessionId: string, updates: any): Promise<any> {
    const [result] = await db
      .update(agendaSessions)
      .set(updates)
      .where(eq(agendaSessions.id, sessionId))
      .returning();
    return result;
  }

  async deleteAgendaSession(sessionId: string): Promise<void> {
    await db.delete(agendaSessions).where(eq(agendaSessions.id, sessionId));
  }

  async logActivity(level: string, message: string, metadata: any = {}): Promise<void> {
    await db.insert(systemLogs).values([{
      level,
      message,
      metadata,
    }]);
  }

  async logTokenUsage(data: {
    conversationId: string;
    turnId: string;
    usedTokens: number;
    maxTokens: number;
    truncationApplied: boolean;
  }): Promise<void> {
    try {
      await db.insert(tokenUsage).values(data);
    } catch (error) {
      console.error('Failed to log token usage:', error);
    }
  }


  async getConversationSummary(conversationId: string): Promise<any | undefined> {
    try {
      const [summary] = await db
        .select()
        .from(conversationSummaries)
        .where(eq(conversationSummaries.conversationId, conversationId))
        .orderBy(desc(conversationSummaries.updatedAt))
        .limit(1);
      
      return summary;
    } catch (error) {
      console.error('Failed to get conversation summary:', error);
      return undefined;
    }
  }

  async createConversationSummary(summary: {
    conversationId: string;
    summary: string;
    messageCount: number;
    totalMessageCount: number;
    originalTokens: number;
    summaryTokens: number;
    compressionRatio: number;
  }): Promise<any> {
    try {
      const [newSummary] = await db
        .insert(conversationSummaries)
        .values(summary)
        .returning();
      
      return newSummary;
    } catch (error) {
      console.error('Failed to create conversation summary:', error);
      throw error;
    }
  }

  async updateConversationSummary(conversationId: string, updates: {
    summary: string;
    messageCount: number;
    totalMessageCount: number;
    originalTokens: number;
    summaryTokens: number;
    compressionRatio: number;
  }): Promise<any> {
    try {
      const [updatedSummary] = await db
        .update(conversationSummaries)
        .set({
          ...updates,
          updatedAt: new Date()
        })
        .where(eq(conversationSummaries.conversationId, conversationId))
        .returning();
      
      return updatedSummary;
    } catch (error) {
      console.error('Failed to update conversation summary:', error);
      throw error;
    }
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async getTestUsers(): Promise<User[]> {
    return await db.select().from(users).where(eq(users.isTestUser, true)).orderBy(desc(users.createdAt));
  }
}

export const storage = new DatabaseStorage();
