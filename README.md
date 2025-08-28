# Conference AI Assistant System

A comprehensive real-time, multi-channel AI assistant that provides conference support across web chat, web voice, WhatsApp, and phone channels. The system features cross-channel conversation continuity, intelligent escalation, and comprehensive admin management capabilities.

## 🌟 Key Features

### Multi-Channel Communication
- **Web Chat**: Text-based conversation interface with rich formatting
- **Web Voice**: Real-time voice chat using OpenAI Realtime API with WebRTC
- **WhatsApp**: Text and voice messaging via Twilio integration  
- **Phone Calls**: Voice communication through Twilio voice channels
- **Cross-Channel Continuity**: Seamless conversation history across all channels

### AI-Powered Assistance
- **OpenAI Integration**: Advanced conversation handling with GPT-4o
- **Conference Context**: AI trained on conference agenda, speakers, and logistics
- **Intelligent Escalation**: Smart decision-making for when to involve human admins
- **Token Management**: Efficient context preservation and conversation threading

### Admin Management System
- **Dual User Architecture**: Separate admin and attendee user systems
- **Multi-Channel Notifications**: Email, WhatsApp, and dashboard alerts for admins
- **Support Ticket Management**: Complete workflow from escalation to resolution
- **Real-Time Dashboard**: Live metrics, conversation monitoring, and system health

### Security & Access Control
- **Pre-Approval Workflows**: Allowlist-based registration for controlled access
- **UUID-Based Portal Access**: Secure attendee authentication without passwords
- **Admin Authentication**: JWT-based secure admin access with role-based permissions
- **Individual Verification**: Separate email and phone verification systems

## 🏗️ Architecture

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** + shadcn/ui components
- **Wouter** for client-side routing
- **TanStack Query** for server state management
- **WebRTC** for real-time voice communication

### Backend  
- **Node.js** + **Express.js** with TypeScript
- **PostgreSQL** with Drizzle ORM
- **OpenAI Realtime API** for voice interactions
- **Twilio SDK** for WhatsApp and voice channels
- **JWT Authentication** for admin access

### Database
- **Neon Serverless PostgreSQL** for scalable cloud storage
- **Drizzle Kit** for schema management and migrations
- **Connection Pooling** for optimal performance

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL database (or Neon account)
- OpenAI API key
- Twilio account (for WhatsApp/Voice)
- Gmail account (for email notifications)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd conference-ai-assistant
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Configure the following in `.env`:
   ```
   DATABASE_URL=your_neon_database_url
   OPENAI_API_KEY=your_openai_api_key
   TWILIO_ACCOUNT_SID=your_twilio_sid
   TWILIO_AUTH_TOKEN=your_twilio_token  
   TWILIO_PHONE_NUMBER=your_twilio_number
   TWILIO_WHATSAPP_NUMBER=your_twilio_whatsapp_number
   GMAIL_USER=your_gmail_address
   GMAIL_APP_PASSWORD=your_gmail_app_password
   JWT_SECRET=your_jwt_secret
   ```

4. **Initialize the database**
   ```bash
   npm run db:push
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

The application will be available at `http://localhost:5000`

## 📋 Usage Guide

### For Conference Attendees

1. **Registration**: Use allowlisted email or phone number to register via OTP
2. **Portal Access**: Access your personalized portal via UUID link  
3. **Multi-Channel Chat**: 
   - Text chat via web interface
   - Voice chat with real-time AI responses
   - WhatsApp messaging for mobile convenience
   - Phone calls for voice-only interactions
4. **Conference Information**: Ask about agenda, speakers, networking, logistics

### For Administrators

1. **Admin Dashboard**: Access at `/admin` with username/password
2. **User Management**: View, edit, and manage attendee accounts
3. **Support Tickets**: Handle escalated requests from AI assistant
4. **Allowlist Management**: Control registration access via email/phone allowlists
5. **System Monitoring**: View real-time metrics and conversation analytics

## 🔧 Configuration

### Admin User Setup
Create admin accounts via the dashboard or API:
```javascript
{
  username: "admin",
  password: "secure_password",
  role: "admin",
  email: "admin@conference.com",
  phone: "+1234567890",
  notificationPreferences: {
    email: true,
    whatsapp: true,
    supportTickets: true
  }
}
```

### Allowlist Configuration
Configure access control via:
- **Email Allowlists**: Specific emails or domains (`@company.com`)
- **Phone Allowlists**: Specific numbers or country prefixes (`+1`)

### AI Escalation Rules
The system uses intelligent escalation logic:

- **ALWAYS Escalate**: Technical issues, complaints, explicit admin requests
- **ESCALATE AFTER HELPING**: Complex logistics, agenda changes, networking coordination  
- **NEVER Escalate Alone**: Standard questions AI can answer confidently

## 📡 API Endpoints

### User Management
- `GET /api/users/:uuid` - Get user details
- `GET /api/users/:uuid/messages` - Get conversation history
- `POST /api/users/:uuid/verify-contact` - Verify email/phone

### Chat & Communication
- `POST /api/chat` - Send text message
- `POST /api/realtime/voice-message` - Handle voice messages
- `POST /api/twilio/whatsapp` - WhatsApp webhook
- `POST /api/twilio/voice` - Voice call webhook

### Admin Dashboard
- `GET /api/admin/dashboard/metrics` - System metrics
- `GET /api/admin/support-tickets` - Support ticket management
- `GET /api/admin/conversations` - Conversation monitoring
- `POST /api/admin/admin-users` - Create admin accounts

## 🎯 Key Integrations

### OpenAI Services
- **GPT-4o**: Primary conversation AI with conference context
- **Realtime API**: Ultra-low latency voice conversations with WebRTC
- **Function Calling**: Tool integration for email, WhatsApp, and escalation

### Twilio Communication
- **WhatsApp Business API**: Rich messaging with media support
- **Voice API**: Phone call handling with TwiML responses
- **SMS Fallback**: OTP delivery when WhatsApp unavailable

### Email Services  
- **Gmail Integration**: Development-ready email notifications
- **SendGrid/Resend Ready**: Production email service support
- **Template System**: Rich HTML email formatting

## 🔒 Security Features

### Authentication & Authorization
- **Dual User Systems**: Separate admin and attendee authentication
- **JWT Tokens**: Secure admin session management
- **Password Security**: Bcrypt hashing with salt rounds
- **Role-Based Access**: Admin/viewer role permissions

### Data Protection
- **Input Validation**: Zod schema validation for all inputs
- **SQL Injection Prevention**: Parameterized queries with Drizzle ORM
- **CORS Configuration**: Controlled cross-origin access
- **Environment Secrets**: Secure API key management

### Privacy Controls
- **Data Minimization**: Only collect necessary user information
- **Conversation Privacy**: User data isolated by UUID
- **Admin Audit Trails**: Track all administrative actions
- **GDPR Compliance**: User data management and deletion support

## 📊 Monitoring & Analytics

### Real-Time Metrics
- **Active Conversations**: Live conversation count across channels
- **Response Times**: AI and admin response performance
- **Channel Health**: Service status for each communication channel
- **Token Usage**: OpenAI API consumption tracking

### System Logging
- **Structured Logs**: JSON logging with trace IDs
- **Error Tracking**: Comprehensive error handling and reporting
- **Performance Monitoring**: Database query and API response times
- **User Activity**: Conversation patterns and feature usage

## 🚀 Deployment

### Production Setup
1. **Environment Configuration**: Set production environment variables
2. **Database Migration**: Run `npm run db:push` against production database
3. **Admin Account Creation**: Create initial admin users
4. **Service Integration**: Configure Twilio, OpenAI, and email services
5. **Domain Configuration**: Set up custom domains and SSL certificates

### Scaling Considerations
- **Database Connection Pooling**: Neon serverless handles automatic scaling
- **Load Balancing**: Multiple server instances with shared database
- **CDN Integration**: Static asset delivery optimization
- **Queue Systems**: Handle high-volume notifications and processing

## 📚 Documentation

### Additional Resources
- [Admin System Documentation](./ADMIN_SYSTEM_DOCUMENTATION.md) - Complete admin workflow guide
- [System Overview](./SYSTEM_OVERVIEW.md) - Detailed architecture documentation  
- [Security Review](./SECURITY_REVIEW.md) - Security analysis and recommendations
- [Email Setup Guide](./EMAIL_SETUP.md) - Email service configuration
- [WhatsApp Setup Guide](./WHATSAPP_SETUP.md) - WhatsApp integration setup

### Development Guidelines
- [TypeScript Best Practices](./docs/typescript-guidelines.md)
- [Database Schema Design](./docs/schema-design.md)
- [API Development Standards](./docs/api-standards.md)
- [Testing Strategies](./docs/testing-guide.md)

## 🤝 Contributing

### Development Workflow
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes with proper TypeScript types
4. Add tests for new functionality
5. Run the test suite (`npm test`)
6. Submit a pull request

### Code Standards
- **TypeScript**: Strict type checking enabled
- **ESLint**: Code quality and consistency rules  
- **Prettier**: Automated code formatting
- **Conventional Commits**: Structured commit messages

## 📞 Support

### Getting Help
- **Documentation**: Check the comprehensive docs in this repository
- **Issues**: Report bugs and feature requests via GitHub Issues
- **Discussions**: Community support and questions via GitHub Discussions

### Enterprise Support
For enterprise deployments, custom integrations, or priority support, contact the development team for consulting services.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **OpenAI** for advanced AI capabilities and Realtime API
- **Twilio** for robust communication infrastructure  
- **Neon** for serverless PostgreSQL hosting
- **Vercel** for deployment platform and developer experience
- **shadcn/ui** for beautiful, accessible component library

---

**Built with ❤️ for seamless conference experiences**

*Last updated: August 20, 2025*#   b e l l m o n d o - t e s t - d e p l o y  
 