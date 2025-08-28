import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, uuid, jsonb, real, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table with UUID-based portal access
export const users = pgTable("users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  uuid: uuid("uuid").unique().notNull().default(sql`gen_random_uuid()`),
  name: text("name"),
  email: text("email"),
  phone: text("phone"),
  isTestUser: boolean("is_test_user").default(false),
  emailVerified: boolean("email_verified").default(false),
  phoneVerified: boolean("phone_verified").default(false),
  // Password protection fields
  passwordHash: text("password_hash"),
  passwordSet: boolean("password_set").default(false),
  requirePassword: boolean("require_password").default(true),
  failedAttempts: integer("failed_attempts").default(0),
  lockedUntil: timestamp("locked_until"),
  preferences: jsonb("preferences").$type<{
    notifications?: boolean;
    voiceEnabled?: boolean;
    language?: string;
    voiceModel?: 'openai' | 'elevenlabs';
  }>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Allow lists for registration control
export const allowlistEmails = pgTable("allowlist_emails", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").unique(), // Optional for domain-only entries
  domain: text("domain"), // for domain-based allows like "@company.com"
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const allowlistPhones = pgTable("allowlist_phones", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  phone: text("phone").notNull().unique(),
  prefix: text("prefix"), // for prefix-based allows like "+44"
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Conversations across channels
export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull(),
  channel: text("channel").notNull(), // 'web_text', 'web_voice', 'whatsapp_text', 'whatsapp_voice', 'twilio_voice'
  status: text("status").notNull().default('active'), // 'active', 'completed', 'failed'
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
  // ElevenLabs integration fields
  elevenLabsConversationId: text("eleven_labs_conversation_id").unique(),
  metadata: jsonb("metadata").$type<{
    sessionId?: string;
    phoneNumber?: string;
    twilioSid?: string;
    twilioMessageSid?: string;
    callSid?: string;
    realtimeSessionId?: string;
    voiceModel?: string;
    tokenUsage?: {
      promptTokens?: number;
      completionTokens?: number;
      totalTokens?: number;
    };
  }>().default({}),
});

// Messages within conversations
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: uuid("conversation_id").notNull(),
  direction: text("direction").notNull(), // 'inbound', 'outbound'
  content: text("content").notNull(),
  channel: text("channel").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  tokenUsage: integer("token_usage"),
  // ElevenLabs integration fields
  elevenLabsMessageId: text("eleven_labs_message_id").unique(),
  metadata: jsonb("metadata").$type<{
    audioUrl?: string;
    transcriptConfidence?: number;
    summaryApplied?: boolean;
  }>().default({}),
});

// Message embeddings for semantic search and recall
export const messageEmbeddings = pgTable("message_embeddings", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  messageId: uuid("message_id").notNull(),
  embedding: real("embedding").array().notNull(), // OpenAI text-embedding-ada-002 vector (1536 dimensions)
  content: text("content").notNull(), // Stored for search results
  contentType: text("content_type").notNull().default('message'), // 'message', 'summary', 'topic'
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Cross-channel conversation summaries (enhanced for token management)
export const conversationSummaries = pgTable("conversation_summaries", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: uuid("conversation_id").notNull().unique(),
  summary: text("summary").notNull(),
  messageCount: integer("message_count").notNull(), // Messages that were summarized
  totalMessageCount: integer("total_message_count").notNull(), // Total messages in conversation at time of summary
  originalTokens: integer("original_tokens").notNull(),
  summaryTokens: integer("summary_tokens").notNull(),
  compressionRatio: real("compression_ratio").notNull(), // summaryTokens / originalTokens
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Debug data for development and testing
export const debugData = pgTable("debug_data", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: uuid("conversation_id"),
  messageId: uuid("message_id"),
  userId: uuid("user_id"),
  debugLevel: text("debug_level").notNull(), // 'all', 'test_users', 'none'
  systemPrompt: text("system_prompt"),
  userPrompt: text("user_prompt"),
  aiResponse: text("ai_response"),
  context: jsonb("context").$type<{
    agenda?: any;
    userInfo?: any;
    conversationHistory?: any[];
    currentTime?: string;
    channel?: string;
  }>().default({}),
  tokensUsed: integer("tokens_used"),
  processingTime: integer("processing_time_ms"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Conference agenda structure (matches current database schema)
export const agendaDays = pgTable("agenda_days", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  date: text("date").notNull(), // Current DB has text, not date type
  theme: text("theme"),
  dayNumber: integer("day_number"),
  title: text("title").notNull(),
});

export const agendaSessions = pgTable("agenda_sessions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  dayId: uuid("day_id").notNull().references(() => agendaDays.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  description: text("description"),
  startTime: timestamp("start_time").notNull(), // Matching actual DB schema
  endTime: timestamp("end_time").notNull(), // Matching actual DB schema  
  speaker: text("speaker"),
  location: text("location"),
  sessionType: text("session_type").notNull().default('presentation'),
  capacity: integer("capacity"),
  registrationRequired: boolean("registration_required").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

// Feedback collection
export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull(),
  sessionId: uuid("session_id"),
  questionId: text("question_id"),
  response: text("response").notNull(),
  rating: integer("rating"), // 1-5 scale
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// System configuration
export const prompts = pgTable("prompts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // 'system', 'greeting', 'feedback', etc.
  content: text("content").notNull(),
  active: boolean("active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// System logs for observability
export const systemLogs = pgTable("system_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  level: text("level").notNull(), // 'info', 'warn', 'error'
  message: text("message").notNull(),
  traceId: text("trace_id"),
  channel: text("channel"),
  userId: uuid("user_id"),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Token usage tracking
export const tokenUsage = pgTable("token_usage", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: uuid("conversation_id").notNull(),
  turnId: text("turn_id"),
  usedTokens: integer("used_tokens").notNull(),
  maxTokens: integer("max_tokens").notNull(),
  truncationApplied: boolean("truncation_applied").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Admin users for dashboard access
export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(), // hashed
  role: text("role").notNull().default('admin'), // 'admin', 'viewer'
  email: text("email"), // for admin notifications
  phone: text("phone"), // for WhatsApp notifications
  notificationPreferences: jsonb("notification_preferences").$type<{
    email?: boolean;
    whatsapp?: boolean;
    dashboard?: boolean;
    supportTickets?: boolean;
    systemAlerts?: boolean;
  }>().default({ email: true, dashboard: true, supportTickets: true }),
  lastLogin: timestamp("last_login"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Admin support tickets for escalation system
export const adminSupportTickets = pgTable("admin_support_tickets", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull(),
  conversationId: uuid("conversation_id"), // Original conversation that triggered the escalation
  status: text("status").notNull().default('open'), // 'open', 'in_progress', 'resolved', 'closed'
  priority: text("priority").notNull().default('normal'), // 'low', 'normal', 'high', 'urgent'
  category: text("category").notNull().default('general'), // 'technical', 'agenda', 'logistics', 'complaint', 'general'
  subject: text("subject").notNull(),
  userMessage: text("user_message").notNull(), // The original user message that triggered escalation
  aiContext: text("ai_context"), // AI's assessment of the situation
  adminResponse: text("admin_response"), // Admin's response
  assignedAdminId: uuid("assigned_admin_id"), // Future: when we have multiple admins
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  respondedAt: timestamp("responded_at"), // When admin responded
  closedAt: timestamp("closed_at"),
  metadata: jsonb("metadata").$type<{
    channel?: string;
    originalConversationContext?: string[];
    userContactPreference?: 'email' | 'whatsapp' | 'both';
    notificationsSent?: {
      escalated?: { email?: boolean; whatsapp?: boolean; timestamp?: string };
      responded?: { email?: boolean; whatsapp?: boolean; timestamp?: string };
    };
  }>().default({}),
});

// Admin responses linked to support tickets
export const adminResponses = pgTable("admin_responses", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: uuid("ticket_id").notNull(),
  adminId: uuid("admin_id"), // Future: when we have admin user accounts
  responseText: text("response_text").notNull(),
  isInternal: boolean("is_internal").default(false), // Internal note vs user-facing response
  createdAt: timestamp("created_at").defaultNow().notNull(),
  sentToUser: boolean("sent_to_user").default(false),
  sentAt: timestamp("sent_at"),
  metadata: jsonb("metadata").$type<{
    sentVia?: ('email' | 'whatsapp')[];
    deliveryStatus?: {
      email?: { success: boolean; messageId?: string; error?: string };
      whatsapp?: { success: boolean; messageId?: string; error?: string };
    };
  }>().default({}),
});

// Secure sessions table
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  data: text("data").notNull(), // Encrypted session data
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Audit logs table
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 100 }).notNull(),
  resource: varchar("resource", { length: 100 }),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  metadata: jsonb("metadata").$type<{
    sessionId?: string;
    requestPath?: string;
    requestMethod?: string;
    responseStatus?: number;
    errorMessage?: string;
    additionalData?: any;
  }>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  conversations: many(conversations),
  feedback: many(feedback),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, { fields: [conversations.userId], references: [users.id] }),
  messages: many(messages),
  summaries: many(conversationSummaries),
  tokenUsage: many(tokenUsage),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
  embeddings: many(messageEmbeddings),
}));

export const messageEmbeddingsRelations = relations(messageEmbeddings, ({ one }) => ({
  message: one(messages, { fields: [messageEmbeddings.messageId], references: [messages.id] }),
}));

export const agendaDaysRelations = relations(agendaDays, ({ many }) => ({
  sessions: many(agendaSessions),
}));

export const agendaSessionsRelations = relations(agendaSessions, ({ one, many }) => ({
  day: one(agendaDays, { fields: [agendaSessions.dayId], references: [agendaDays.id] }),
  feedback: many(feedback),
}));

export const feedbackRelations = relations(feedback, ({ one }) => ({
  user: one(users, { fields: [feedback.userId], references: [users.id] }),
  session: one(agendaSessions, { fields: [feedback.sessionId], references: [agendaSessions.id] }),
}));

export const adminSupportTicketsRelations = relations(adminSupportTickets, ({ one, many }) => ({
  user: one(users, { fields: [adminSupportTickets.userId], references: [users.id] }),
  conversation: one(conversations, { fields: [adminSupportTickets.conversationId], references: [conversations.id] }),
  responses: many(adminResponses),
}));

export const adminResponsesRelations = relations(adminResponses, ({ one }) => ({
  ticket: one(adminSupportTickets, { fields: [adminResponses.ticketId], references: [adminSupportTickets.id] }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });
export const insertConversationSchema = createInsertSchema(conversations).omit({ id: true, startedAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, timestamp: true });
export const insertAgendaDaySchema = createInsertSchema(agendaDays).omit({ id: true });
export const insertAgendaSessionSchema = createInsertSchema(agendaSessions).omit({ id: true });
export const insertFeedbackSchema = createInsertSchema(feedback).omit({ id: true, createdAt: true });
export const insertAllowlistEmailSchema = createInsertSchema(allowlistEmails).omit({ id: true, createdAt: true });
export const insertAllowlistPhoneSchema = createInsertSchema(allowlistPhones).omit({ id: true, createdAt: true });
export const insertAdminUserSchema = createInsertSchema(adminUsers).omit({ id: true, createdAt: true, lastLogin: true });
export const insertDebugDataSchema = createInsertSchema(debugData).omit({ id: true, createdAt: true });
export const insertAdminSupportTicketSchema = createInsertSchema(adminSupportTickets).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAdminResponseSchema = createInsertSchema(adminResponses).omit({ id: true, createdAt: true });
export const insertMessageEmbeddingSchema = createInsertSchema(messageEmbeddings).omit({ id: true, createdAt: true });
export const insertSessionSchema = createInsertSchema(sessions).omit({ id: true, createdAt: true });
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ id: true, createdAt: true });

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type AgendaDay = typeof agendaDays.$inferSelect;
export type AgendaSession = typeof agendaSessions.$inferSelect;
export type Feedback = typeof feedback.$inferSelect;
export type AllowlistEmail = typeof allowlistEmails.$inferSelect;
export type AllowlistPhone = typeof allowlistPhones.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type SystemLog = typeof systemLogs.$inferSelect;
export type TokenUsage = typeof tokenUsage.$inferSelect;
export type ConversationSummary = typeof conversationSummaries.$inferSelect;
export type InsertConversationSummary = typeof conversationSummaries.$inferInsert;
export type DebugData = typeof debugData.$inferSelect;
export type InsertDebugData = z.infer<typeof insertDebugDataSchema>;
export type AdminSupportTicket = typeof adminSupportTickets.$inferSelect;
export type InsertAdminSupportTicket = z.infer<typeof insertAdminSupportTicketSchema>;
export type AdminResponse = typeof adminResponses.$inferSelect;
export type InsertAdminResponse = z.infer<typeof insertAdminResponseSchema>;
export type MessageEmbedding = typeof messageEmbeddings.$inferSelect;
export type InsertMessageEmbedding = z.infer<typeof insertMessageEmbeddingSchema>;
export type Session = typeof sessions.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
// Type alias for conversation channels/types
export type ConversationType = 'web_text' | 'web_voice' | 'whatsapp_text' | 'whatsapp_voice' | 'twilio_voice';
