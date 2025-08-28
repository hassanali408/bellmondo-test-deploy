import 'dotenv/config';
import { db } from './db';
import {
  users,
  allowlistEmails,
  allowlistPhones,
  conversations,
  messages,
  conversationSummaries,
  debugData,
  agendaDays,
  agendaSessions,
  feedback,
  prompts,
  systemLogs,
  tokenUsage,
  adminSupportTickets,
  adminResponses
} from '../shared/schema';

const seedData = async () => {
  console.log('🌱 Starting database seeding...');

  try {
    // Clear existing data (optional - comment out if you want to keep existing data)
    console.log('🧹 Clearing existing data...');
    await db.delete(adminResponses);
    await db.delete(adminSupportTickets);
    await db.delete(tokenUsage);
    await db.delete(debugData);
    await db.delete(conversationSummaries);
    await db.delete(messages);
    await db.delete(conversations);
    await db.delete(feedback);
    await db.delete(agendaSessions);
    await db.delete(agendaDays);
    await db.delete(systemLogs);
    await db.delete(users);
    await db.delete(allowlistEmails);
    await db.delete(allowlistPhones);

    console.log('✅ Data cleared successfully');

    // 1. Seed allowlist data
    console.log('📧 Seeding allowlist data...');
    const allowlistEmailData = [
      { email: 'testmail4233@gmail.com', domain: null },
      { email: 'admin@bellmondo.com', domain: null },
      { email: null, domain: '@bellmondo.com' },
      { email: null, domain: '@gmail.com' },
      { email: null, domain: '@test.com' }
    ];

    const allowlistPhoneData = [
      { phone: '+923471331314', prefix: '+92' },
      { phone: '+1234567890', prefix: '+1' },
      { phone: '+447700900000', prefix: '+44' }
    ];

    await db.insert(allowlistEmails).values(allowlistEmailData);
    await db.insert(allowlistPhones).values(allowlistPhoneData);
    console.log('✅ Allowlist data seeded');

    // 2. Seed users
    console.log('👥 Seeding users...');
    const userData = [
      {
        uuid: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Test User',
        email: 'testmail4233@gmail.com',
        phone: '+923471331314',
        isTestUser: true,
        emailVerified: true,
        phoneVerified: true,
        preferences: {
          notifications: true,
          voiceEnabled: true,
          language: 'en'
        }
      },
      {
        uuid: '550e8400-e29b-41d4-a716-446655440002',
        name: 'John Smith',
        email: 'john.smith@bellmondo.com',
        phone: '+1234567890',
        isTestUser: false,
        emailVerified: true,
        phoneVerified: false,
        preferences: {
          notifications: true,
          voiceEnabled: false,
          language: 'en'
        }
      },
      {
        uuid: '550e8400-e29b-41d4-a716-446655440003',
        name: 'Sarah Johnson',
        email: 'sarah.j@test.com',
        phone: '+447700900000',
        isTestUser: false,
        emailVerified: true,
        phoneVerified: true,
        preferences: {
          notifications: false,
          voiceEnabled: true,
          language: 'en'
        }
      }
    ];

    const insertedUsers = await db.insert(users).values(userData).returning();
    console.log('✅ Users seeded');

    // 3. Admin users are created separately using the create-admin script
    console.log('👑 Skipping admin user creation (use create-admin script instead)...');

    // 4. Seed agenda days and sessions
    console.log('📅 Seeding agenda data...');
    const agendaDayData = [
      {
        date: '2025-08-22',
        theme: 'AI and Future of Work',
        dayNumber: 1,
        title: 'Day 1: Introduction to AI'
      },
      {
        date: '2025-08-23',
        theme: 'Machine Learning Applications',
        dayNumber: 2,
        title: 'Day 2: ML in Practice'
      },
      {
        date: '2025-08-24',
        theme: 'Ethics and Governance',
        dayNumber: 3,
        title: 'Day 3: Responsible AI'
      },
      {
        date: '2025-08-25',
        theme: 'Natural Language Processing',
        dayNumber: 4,
        title: 'Day 4: NLP and Language Models'
      },
      {
        date: '2025-08-26',
        theme: 'Computer Vision and Robotics',
        dayNumber: 5,
        title: 'Day 5: Vision and Robotics'
      },
      {
        date: '2025-08-27',
        theme: 'AI in Business and Finance',
        dayNumber: 6,
        title: 'Day 6: AI for Business'
      },
      {
        date: '2025-08-28',
        theme: 'Future Trends and Closing',
        dayNumber: 7,
        title: 'Day 7: Future of AI'
      }
    ];

    const insertedAgendaDays = await db.insert(agendaDays).values(agendaDayData).returning();

    const agendaSessionData = [
      {
        dayId: insertedAgendaDays[0].id,
        title: 'Welcome and Keynote',
        description: 'Opening session with industry leaders',
        startTime: new Date('2025-08-22T09:00:00Z'),
        endTime: new Date('2025-08-22T10:30:00Z'),
        speaker: 'Dr. Jane Doe',
        location: 'Main Hall',
        sessionType: 'keynote',
        capacity: 500,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[0].id,
        title: 'AI Fundamentals Workshop',
        description: 'Hands-on workshop for beginners',
        startTime: new Date('2025-08-22T11:00:00Z'),
        endTime: new Date('2025-08-22T12:30:00Z'),
        speaker: 'Prof. John Smith',
        location: 'Workshop Room A',
        sessionType: 'workshop',
        capacity: 50,
        registrationRequired: true
      },
      {
        dayId: insertedAgendaDays[0].id,
        title: 'AI Ethics Panel Discussion',
        description: 'Interactive panel on AI ethics and responsible development',
        startTime: new Date('2025-08-22T14:00:00Z'),
        endTime: new Date('2025-08-22T15:30:00Z'),
        speaker: 'Panel of Experts',
        location: 'Main Hall',
        sessionType: 'panel',
        capacity: 300,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[1].id,
        title: 'ML in Healthcare',
        description: 'Case studies and applications',
        startTime: new Date('2025-08-23T09:00:00Z'),
        endTime: new Date('2025-08-23T10:30:00Z'),
        speaker: 'Dr. Sarah Johnson',
        location: 'Conference Room B',
        sessionType: 'presentation',
        capacity: 200,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[1].id,
        title: 'Machine Learning Workshop',
        description: 'Hands-on ML coding session',
        startTime: new Date('2025-08-23T11:00:00Z'),
        endTime: new Date('2025-08-23T12:30:00Z'),
        speaker: 'Dr. Michael Chen',
        location: 'Computer Lab A',
        sessionType: 'workshop',
        capacity: 40,
        registrationRequired: true
      },
      {
        dayId: insertedAgendaDays[2].id,
        title: 'AI Governance Framework',
        description: 'Building responsible AI systems',
        startTime: new Date('2025-08-24T09:00:00Z'),
        endTime: new Date('2025-08-24T10:30:00Z'),
        speaker: 'Prof. Emily Rodriguez',
        location: 'Conference Room A',
        sessionType: 'presentation',
        capacity: 150,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[2].id,
        title: 'Ethics in AI Development',
        description: 'Workshop on ethical AI practices',
        startTime: new Date('2025-08-24T11:00:00Z'),
        endTime: new Date('2025-08-24T12:30:00Z'),
        speaker: 'Dr. David Kim',
        location: 'Workshop Room B',
        sessionType: 'workshop',
        capacity: 60,
        registrationRequired: true
      },
      {
        dayId: insertedAgendaDays[3].id,
        title: 'NLP Breakthroughs',
        description: 'Latest advances in natural language processing',
        startTime: new Date('2025-08-25T09:00:00Z'),
        endTime: new Date('2025-08-25T10:30:00Z'),
        speaker: 'Dr. Lisa Wang',
        location: 'Main Hall',
        sessionType: 'presentation',
        capacity: 250,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[3].id,
        title: 'Language Model Workshop',
        description: 'Building and fine-tuning language models',
        startTime: new Date('2025-08-25T11:00:00Z'),
        endTime: new Date('2025-08-25T12:30:00Z'),
        speaker: 'Dr. Alex Thompson',
        location: 'Computer Lab B',
        sessionType: 'workshop',
        capacity: 35,
        registrationRequired: true
      },
      {
        dayId: insertedAgendaDays[4].id,
        title: 'Computer Vision Advances',
        description: 'State-of-the-art computer vision technologies',
        startTime: new Date('2025-08-26T09:00:00Z'),
        endTime: new Date('2025-08-26T10:30:00Z'),
        speaker: 'Dr. Robert Martinez',
        location: 'Conference Room C',
        sessionType: 'presentation',
        capacity: 180,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[4].id,
        title: 'Robotics and AI Integration',
        description: 'AI-powered robotics systems',
        startTime: new Date('2025-08-26T11:00:00Z'),
        endTime: new Date('2025-08-26T12:30:00Z'),
        speaker: 'Dr. Jennifer Lee',
        location: 'Robotics Lab',
        sessionType: 'workshop',
        capacity: 30,
        registrationRequired: true
      },
      {
        dayId: insertedAgendaDays[5].id,
        title: 'AI in Financial Services',
        description: 'AI applications in banking and finance',
        startTime: new Date('2025-08-27T09:00:00Z'),
        endTime: new Date('2025-08-27T10:30:00Z'),
        speaker: 'Dr. Kevin O\'Connor',
        location: 'Main Hall',
        sessionType: 'presentation',
        capacity: 200,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[5].id,
        title: 'Business AI Strategy',
        description: 'Implementing AI in business operations',
        startTime: new Date('2025-08-27T11:00:00Z'),
        endTime: new Date('2025-08-27T12:30:00Z'),
        speaker: 'Dr. Maria Garcia',
        location: 'Conference Room B',
        sessionType: 'workshop',
        capacity: 80,
        registrationRequired: true
      },
      {
        dayId: insertedAgendaDays[6].id,
        title: 'Future of AI Panel',
        description: 'Experts discuss the next decade of AI',
        startTime: new Date('2025-08-28T09:00:00Z'),
        endTime: new Date('2025-08-28T10:30:00Z'),
        speaker: 'Panel of AI Leaders',
        location: 'Main Hall',
        sessionType: 'panel',
        capacity: 400,
        registrationRequired: false
      },
      {
        dayId: insertedAgendaDays[6].id,
        title: 'Closing Ceremony',
        description: 'Conference wrap-up and networking',
        startTime: new Date('2025-08-28T11:00:00Z'),
        endTime: new Date('2025-08-28T12:30:00Z'),
        speaker: 'Conference Organizers',
        location: 'Main Hall',
        sessionType: 'ceremony',
        capacity: 500,
        registrationRequired: false
      }
    ];

    await db.insert(agendaSessions).values(agendaSessionData);
    console.log('✅ Agenda data seeded');

    // 5. Seed conversations
    console.log('💬 Seeding conversations...');
    const conversationData = [
      {
        userId: insertedUsers[0].id,
        channel: 'web_text',
        status: 'active',
        metadata: {
          sessionId: 'session_001',
          voiceModel: 'gpt-4',
          tokenUsage: {
            promptTokens: 150,
            completionTokens: 75,
            totalTokens: 225
          }
        }
      },
      {
        userId: insertedUsers[0].id,
        channel: 'whatsapp_text',
        status: 'completed',
        endedAt: new Date(),
        metadata: {
          sessionId: 'session_002',
          phoneNumber: '+923471331314',
          twilioSid: 'TW123456789',
          tokenUsage: {
            promptTokens: 200,
            completionTokens: 100,
            totalTokens: 300
          }
        }
      },
      {
        userId: insertedUsers[1].id,
        channel: 'web_voice',
        status: 'active',
        metadata: {
          sessionId: 'session_003',
          voiceModel: 'gpt-4',
          tokenUsage: {
            promptTokens: 300,
            completionTokens: 150,
            totalTokens: 450
          }
        }
      }
    ];

    const insertedConversations = await db.insert(conversations).values(conversationData).returning();
    console.log('✅ Conversations seeded');

    // 6. Seed messages
    console.log('📝 Seeding messages...');
    const messageData = [
      {
        conversationId: insertedConversations[0].id,
        direction: 'inbound',
        content: 'Hello! I need help with the conference agenda.',
        channel: 'web_text',
        tokenUsage: 25,
        metadata: {
          summaryApplied: false
        }
      },
      {
        conversationId: insertedConversations[0].id,
        direction: 'outbound',
        content: 'Hi! I\'d be happy to help you with the conference agenda. What specific information are you looking for?',
        channel: 'web_text',
        tokenUsage: 35,
        metadata: {
          summaryApplied: false
        }
      },
      {
        conversationId: insertedConversations[0].id,
        direction: 'inbound',
        content: 'I want to know what sessions are available on Day 1.',
        channel: 'web_text',
        tokenUsage: 20,
        metadata: {
          summaryApplied: false
        }
      },
      {
        conversationId: insertedConversations[1].id,
        direction: 'inbound',
        content: 'Can you send me the conference schedule?',
        channel: 'whatsapp_text',
        tokenUsage: 15,
        metadata: {
          summaryApplied: false
        }
      },
      {
        conversationId: insertedConversations[1].id,
        direction: 'outbound',
        content: 'Of course! Here\'s the conference schedule for all three days...',
        channel: 'whatsapp_text',
        tokenUsage: 45,
        metadata: {
          summaryApplied: false
        }
      }
    ];

    await db.insert(messages).values(messageData);
    console.log('✅ Messages seeded');

    // 7. Seed conversation summaries
    console.log('📋 Seeding conversation summaries...');
    const summaryData = [
      {
        conversationId: insertedConversations[0].id,
        summary: 'User inquired about Day 1 conference sessions and received assistance with agenda information.',
        messageCount: 4,
        totalMessageCount: 6,
        originalTokens: 120,
        summaryTokens: 40,
        compressionRatio: 0.33
      },
      {
        conversationId: insertedConversations[1].id,
        summary: 'User requested conference schedule via WhatsApp and received complete agenda details.',
        messageCount: 3,
        totalMessageCount: 5,
        originalTokens: 90,
        summaryTokens: 30,
        compressionRatio: 0.33
      }
    ];

    await db.insert(conversationSummaries).values(summaryData);
    console.log('✅ Conversation summaries seeded');

    // 8. Seed token usage
    console.log('🔢 Seeding token usage...');
    const tokenUsageData = [
      {
        conversationId: insertedConversations[0].id,
        turnId: 'turn_001',
        usedTokens: 225,
        maxTokens: 4000,
        truncationApplied: false
      },
      {
        conversationId: insertedConversations[1].id,
        turnId: 'turn_002',
        usedTokens: 300,
        maxTokens: 4000,
        truncationApplied: false
      },
      {
        conversationId: insertedConversations[2].id,
        turnId: 'turn_003',
        usedTokens: 450,
        maxTokens: 4000,
        truncationApplied: false
      }
    ];

    await db.insert(tokenUsage).values(tokenUsageData);
    console.log('✅ Token usage seeded');

    // 9. Seed feedback
    console.log('⭐ Seeding feedback...');
    const feedbackData = [
      {
        userId: insertedUsers[0].id,
        sessionId: insertedAgendaDays[0].id,
        questionId: 'overall_rating',
        response: 'Excellent session! Very informative and well-presented.',
        rating: 5
      },
      {
        userId: insertedUsers[1].id,
        sessionId: insertedAgendaDays[1].id,
        questionId: 'content_quality',
        response: 'Good content but could use more practical examples.',
        rating: 4
      }
    ];

    await db.insert(feedback).values(feedbackData);
    console.log('✅ Feedback seeded');

    // 10. Seed prompts
    console.log('💭 Seeding prompts...');
    const promptData = [
      {
        type: 'system',
        content: 'You are a helpful AI assistant for the Bellmondo conference. Help users with agenda information, session details, and general conference support.',
        active: true
      },
      {
        type: 'greeting',
        content: 'Welcome to the Bellmondo Conference! How can I assist you today?',
        active: true
      },
      {
        type: 'feedback',
        content: 'Thank you for your feedback! Your input helps us improve future conferences.',
        active: true
      }
    ];

    await db.insert(prompts).values(promptData);
    console.log('✅ Prompts seeded');

    // 11. Seed system logs
    console.log('📊 Seeding system logs...');
    const systemLogData = [
      {
        level: 'info',
        message: 'Database seeding completed successfully',
        traceId: 'trace_001',
        channel: 'system',
        metadata: { operation: 'seed', timestamp: new Date().toISOString() }
      },
      {
        level: 'info',
        message: 'New user registered: testmail4233@gmail.com',
        traceId: 'trace_002',
        channel: 'registration',
        userId: insertedUsers[0].id,
        metadata: { email: 'testmail4233@gmail.com', phone: '+923471331314' }
      },
      {
        level: 'warn',
        message: 'High token usage detected in conversation',
        traceId: 'trace_003',
        channel: 'monitoring',
        userId: insertedUsers[0].id,
        metadata: { conversationId: insertedConversations[0].id, tokenCount: 225 }
      }
    ];

    await db.insert(systemLogs).values(systemLogData);
    console.log('✅ System logs seeded');

    // 12. Seed debug data
    console.log('🐛 Seeding debug data...');
    const debugDataEntries = [
      {
        conversationId: insertedConversations[0].id,
        userId: insertedUsers[0].id,
        debugLevel: 'all',
        systemPrompt: 'You are a helpful conference assistant.',
        userPrompt: 'Hello! I need help with the conference agenda.',
        aiResponse: 'Hi! I\'d be happy to help you with the conference agenda. What specific information are you looking for?',
        context: {
          agenda: 'Conference agenda data',
          userInfo: 'Test user with verified email and phone',
          conversationHistory: [],
          currentTime: new Date().toISOString(),
          channel: 'web_text'
        },
        tokensUsed: 225,
        processingTime: 1500
      }
    ];

    await db.insert(debugData).values(debugDataEntries);
    console.log('✅ Debug data seeded');

    // 13. Seed admin support tickets
    console.log('🎫 Seeding admin support tickets...');
    const supportTicketData = [
      {
        userId: insertedUsers[0].id,
        conversationId: insertedConversations[0].id,
        status: 'open',
        priority: 'normal',
        category: 'agenda',
        subject: 'Conference Schedule Inquiry',
        userMessage: 'I need help understanding the conference schedule for Day 1.',
        aiContext: 'User is asking about Day 1 conference sessions. This is a standard inquiry that the AI can handle.',
        metadata: {
          channel: 'web_text',
          originalConversationContext: ['User inquired about Day 1 sessions'],
          userContactPreference: 'email' as const,
          notificationsSent: {
            escalated: { email: true, whatsapp: false, timestamp: new Date().toISOString() }
          }
        }
      }
    ];

    const insertedTickets = await db.insert(adminSupportTickets).values(supportTicketData).returning();
    console.log('✅ Admin support tickets seeded');

    // 14. Seed admin responses
    console.log('💬 Seeding admin responses...');
    const adminResponseData = [
      {
        ticketId: insertedTickets[0].id,
        responseText: 'Thank you for your inquiry. I can see you\'re asking about Day 1 sessions. The AI assistant should be able to help you with this. If you need further assistance, please let me know.',
        isInternal: false,
        sentToUser: true,
        sentAt: new Date(),
        metadata: {
          sentVia: ['email' as const],
          deliveryStatus: {
            email: { success: true, messageId: 'email_001' }
          }
        }
      }
    ];

    await db.insert(adminResponses).values(adminResponseData);
    console.log('✅ Admin responses seeded');

    console.log('🎉 Database seeding completed successfully!');
    console.log(`📊 Seeded data:`);
    console.log(`   - ${allowlistEmailData.length} allowlist emails`);
    console.log(`   - ${allowlistPhoneData.length} allowlist phones`);
    console.log(`   - ${userData.length} users`);
    console.log(`   - Admin users (created separately via create-admin script)`);
    console.log(`   - ${agendaDayData.length} agenda days`);
    console.log(`   - ${agendaSessionData.length} agenda sessions`);
    console.log(`   - ${conversationData.length} conversations`);
    console.log(`   - ${messageData.length} messages`);
    console.log(`   - ${summaryData.length} conversation summaries`);
    console.log(`   - ${tokenUsageData.length} token usage records`);
    console.log(`   - ${feedbackData.length} feedback entries`);
    console.log(`   - ${promptData.length} prompts`);
    console.log(`   - ${systemLogData.length} system logs`);
    console.log(`   - ${debugDataEntries.length} debug data entries`);
    console.log(`   - ${supportTicketData.length} support tickets`);
    console.log(`   - ${adminResponseData.length} admin responses`);

  } catch (error) {
    console.error('❌ Error during seeding:', error);
    throw error;
  }
};

// Run the seed function
seedData()
  .then(() => {
    console.log('✅ Seeding completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  });
