# Overview

This is a Conference AI Assistant System - a real-time, multi-channel AI assistant that provides conference support across web chat, web voice, WhatsApp, and phone channels via Twilio. The system features cross-channel conversation continuity, token management for context preservation, OpenAI Realtime API voice chat with WebRTC, strict pre-approval workflows, and comprehensive admin management capabilities. Built as a full-stack TypeScript application with React frontend and Express backend, it's designed to handle conference attendee queries, provide agenda information, and maintain seamless conversation experiences across all communication channels with voice-text mode switching.

## Recent Changes (August 20, 2025)
- ✅ **Voice chat admin tools fully integrated** - Send email, send WhatsApp, and escalate_to_admin functions now available in voice chat through OpenAI Realtime API
- ✅ **UUID/ID data integrity fixed** - Resolved critical bug where voice messages used UUIDs instead of actual user IDs, causing missing conversation history
- ✅ **Database cleanup completed** - Removed 44 orphaned messages and 7 invalid conversations, restoring proper foreign key relationships
- ✅ **Cross-channel conversation continuity restored** - All 67 messages now properly linked across voice and text channels with complete history
- ✅ **Multi-channel admin notification system implemented** - Admins receive support ticket alerts via email, WhatsApp, and dashboard based on individual preferences
- ✅ **Enhanced admin user schema** - Added email/phone fields and notification preferences with granular control over alert channels
- ✅ **Sophisticated escalation decision-making** - AI uses ALWAYS/ESCALATE AFTER HELPING/NEVER escalate logic for intelligent human handoff
- ✅ **Comprehensive admin system documentation** - Complete workflow documentation with notification architecture and user management details
- ✅ **Admin escalation system fully integrated** - Complete OpenAI tool calling integration with escalate_to_admin function for seamless support ticket creation
- ✅ **Chat feedback loop implemented** - Admin responses automatically feed back into user chat history with special highlighting and context preservation
- ✅ **Duplicate notification issue resolved** - Fixed duplicate WhatsApp messages by consolidating notification logic into single ChatFeedbackService call
- ✅ **Enhanced chat interface** - Real conversation history loaded from database instead of localStorage, with admin response highlighting and escalation message styling
- ✅ **Cross-channel conversation continuity** - Admin responses appear in web chat with green highlighting and proper metadata tags
- ✅ **Support ticket management UI** - Complete admin dashboard integration with real-time ticket alerts and management interface
- ✅ **Database-driven message persistence** - All chat messages now stored in database with proper conversation threading and admin response integration
- ✅ Twilio SDK integration completed with WhatsApp and voice channel support
- ✅ OpenAI service implemented for multi-channel AI responses with conference agenda context
- ✅ Database schema updated to support phone numbers and cross-channel conversation tracking
- ✅ Webhook endpoints created for Twilio WhatsApp and voice call processing
- ✅ Admin system test interface added for testing Twilio and OpenAI integrations
- ✅ TwiML response generation for voice call handling with speech recognition
- ✅ Cross-channel conversation continuity with message storage and context retrieval
- ✅ All mock data removed and replaced with real database-driven functionality
- ✅ Dashboard metrics now calculate live data from conversations, users, and system logs
- ✅ Channel status displays real session counts and health monitoring
- ✅ Token usage statistics calculate from actual message token consumption
- ✅ Activity feed shows real system log entries with proper timestamps
- ✅ Conversation table displays actual user conversations with live status updates
- ✅ Complete admin UI built for allowlists, conversations, users, and agenda management
- ✅ Allowlists management with email/phone validation and domain/prefix support
- ✅ Users management with preferences editing, search, sorting, and activity tracking
- ✅ Conversations management with detailed message view, filtering, and real-time status
- ✅ Agenda management with conference days, sessions, speakers, and schedule organization
- ✅ **WhatsApp OTP registration flow fully operational** - Fixed domain allowlist matching bug, integrated proper OTP generation/verification, added comprehensive logging for debugging
- ✅ **Welcome WhatsApp messages implemented** - Automatic post-registration welcome messages with portal URLs, usage instructions for web chat, WhatsApp, and voice calls
- ✅ **Complete registration workflow tested** - Domain-based allowlists (@rainventures.ai), WhatsApp OTP delivery, verification, user creation, and welcome messaging all working end-to-end
- ✅ **Smart re-registration logic implemented** - Users can retry registration if OTP fails, but blocked after account completion with WhatsApp reminder
- ✅ **WhatsApp 24-hour window handling** - Proper error handling for Twilio 63016 errors with user-friendly instructions to restart messaging window
- ✅ **Multi-channel OTP delivery system** - WhatsApp templates (when configured) → Regular WhatsApp → SMS fallback → Support contact for comprehensive delivery assurance
- ✅ **Production-ready template support** - System ready for WhatsApp Business Message Templates with proper fallback mechanisms
- ✅ **Email integration with flexible provider system** - Gmail support for development with easy switching to SendGrid/Resend for production
- ✅ **Dual-channel registration flow** - Both WhatsApp and Email OTP delivery with welcome messages across all channels
- ✅ **Enhanced admin testing interface** - Comprehensive notification testing for WhatsApp and email with real API integration
- ✅ **Test user management system** - Added isTestUser flag to users table with dropdown selection for admin testing
- ✅ **Email service fully operational** - Gmail integration working perfectly for notification testing
- ✅ **Dual-channel welcome messages implemented** - Welcome messages now sent to both WhatsApp AND email upon successful registration
- ✅ **Email/phone verification schema added** - Database includes emailVerified and phoneVerified flags for individual channel verification
- ✅ **Registration and welcome message flow tested** - Complete end-to-end testing of OTP registration with dual-channel welcome message delivery
- ✅ **Contact verification system complete** - Users can edit and verify email/phone contacts with individual channel verification
- ✅ **Verification UI implemented** - Professional dialog interfaces for editing contacts before verification with proper error handling
- ✅ **Backend verification APIs operational** - Send verification codes and verify contacts endpoints working with Gmail and Twilio integration
- ✅ **AI chat formatting enhanced** - Proper formatting for structured responses with bold text, bullet points, and time schedules
- ✅ **Comprehensive agenda viewer implemented** - Full conference schedule with session details, speaker info, and capacity tracking
- ✅ **System documentation complete** - Comprehensive overview document and security review with optimization recommendations

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript, using Wouter for client-side routing
- **Styling**: Tailwind CSS with shadcn/ui component library for consistent design system
- **State Management**: TanStack Query for server state management and caching
- **Component Structure**: Modular approach with separate admin and user portal experiences
- **Real-time Communication**: WebSocket integration for live updates and real-time features

## Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **API Design**: RESTful endpoints with WebSocket support for real-time features
- **Authentication**: JWT-based authentication for admin access
- **File Structure**: Monorepo structure with separate client, server, and shared directories

## Data Storage Solutions
- **Primary Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Database Provider**: Neon serverless PostgreSQL for scalable cloud database
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Connection Pooling**: Connection pooling via Neon serverless driver for optimal performance

## Authentication and Authorization
- **Admin Authentication**: JWT tokens with bcrypt password hashing - admins are separate users (adminUsers table) with distinct roles and notification preferences
- **User Access Control**: UUID-based portal access for conference attendees - regular users (users table) for conference participation
- **Pre-approval System**: Allowlist-based registration using email and phone validation
- **Session Management**: Secure session handling with proper token validation
- **Dual User Architecture**: Separate admin and regular user systems with different access patterns and capabilities

## AI and Communication Integration
- **AI Provider**: OpenAI integration for conversation handling and responses with intelligent escalation decision-making
- **OpenAI Realtime API**: Implemented WebRTC-based voice chat with ephemeral tokens and server-side VAD
- **Multi-channel Support**: Architecture supports web_text, web_voice, whatsapp_text, whatsapp_voice, and twilio_voice channels
- **Context Management**: Token-aware conversation management with cross-channel continuity
- **Voice Configuration**: Alloy voice with embedded agenda context, configurable per user preference
- **Real-time Voice**: WebRTC integration with ultra-low latency for natural conversations
- **Admin Escalation System**: AI uses sophisticated logic (ALWAYS/ESCALATE AFTER HELPING/NEVER) to determine when human oversight adds value
- **Multi-channel Admin Notifications**: Support ticket alerts delivered via email, WhatsApp, and dashboard based on admin preferences

# External Dependencies

## Core AI Services
- **OpenAI API**: Primary AI service for conversation generation and context management
- **Realtime API**: For streaming audio and barge-in functionality in voice channels

## Communication Platforms
- **Twilio**: Voice communication and phone number integration
- **WhatsApp Business API**: WhatsApp messaging integration
- **WebRTC**: Real-time communication for web-based voice features

## Database and Infrastructure
- **Neon Database**: Serverless PostgreSQL hosting with connection pooling
- **Drizzle ORM**: Type-safe database operations and schema management

## Authentication and Security
- **bcrypt**: Password hashing for admin accounts
- **jsonwebtoken**: JWT token generation and validation
- **Radix UI**: Accessible component primitives for form controls and modals

## Development and Deployment
- **Vite**: Frontend build tool and development server
- **ESBuild**: Backend bundling for production deployment
- **TypeScript**: Type safety across the entire application stack
- **Replit**: Development environment with specific plugins for debugging

## Optional Future Integrations
- **ElevenLabs**: Text-to-speech for enhanced voice experiences
- **SendGrid**: Email notifications and communication
- **Analytics Services**: Usage tracking and performance monitoring