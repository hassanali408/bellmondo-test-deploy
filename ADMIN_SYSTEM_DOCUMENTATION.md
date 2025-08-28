# Admin System & Support Documentation

## Overview

The Conference AI Assistant features a comprehensive admin system with intelligent escalation, multi-channel notifications, and complete conversation management. The system distinguishes between regular conference attendees (Users) and administrative staff (Admin Users) with different access levels and capabilities.

## User Architecture

### Regular Users (Conference Attendees)
- **Access Method**: UUID-based portal links (no passwords)
- **Database Table**: `users`
- **Features**: 
  - Chat with AI assistant across multiple channels
  - WhatsApp and Email OTP verification
  - Individual contact verification
  - Cross-channel conversation continuity
  - Support ticket creation via AI escalation

### Admin Users (Staff)
- **Access Method**: Username/password with JWT authentication
- **Database Table**: `admin_users`
- **Features**:
  - Full dashboard access to manage system
  - Support ticket management and response
  - User management and conversation oversight
  - System monitoring and analytics
  - Multi-channel notification preferences

## Admin Notification System

### Notification Channels for Admins

Admins can receive notifications via multiple channels based on their preferences:

1. **Email Notifications**
   - New support ticket alerts
   - System status updates
   - User escalations
   - Priority: Detailed information with full context

2. **WhatsApp Notifications** 
   - Instant mobile alerts for urgent tickets
   - Quick ticket summaries with dashboard links
   - Priority: High-priority and urgent tickets

3. **Dashboard Notifications**
   - Real-time in-app alerts
   - Ticket counters and status updates
   - Live conversation monitoring

### Admin Schema Structure

```sql
admin_users:
  - id: UUID (primary key)
  - username: Unique admin username
  - password: Bcrypt hashed password
  - role: 'admin' | 'viewer' 
  - email: Email address for notifications
  - phone: Phone number for WhatsApp alerts
  - notification_preferences: {
      email: boolean,
      whatsapp: boolean,
      dashboard: boolean,
      supportTickets: boolean,
      systemAlerts: boolean
    }
  - last_login: Last authentication timestamp
  - created_at: Account creation date
```

### Notification Preferences

Admins can configure notification preferences per channel:

- **Email**: `true/false` - Receive detailed email notifications
- **WhatsApp**: `true/false` - Receive instant mobile alerts
- **Dashboard**: `true/false` - Show in-app notifications
- **Support Tickets**: `true/false` - Get notified of new tickets
- **System Alerts**: `true/false` - Receive system-wide notifications

## AI Escalation System

### Intelligent Escalation Logic

The AI uses sophisticated decision-making to determine when to escalate:

#### ALWAYS Escalate (even while providing helpful info):
- User explicitly asks to "speak to admin", "contact support", or "get human help"
- Reports technical problems (login issues, broken features, website errors)  
- Complaints about service, staff, venue, or conference experience
- Incorrect/outdated information in responses that needs correction
- Issues requiring authority (refunds, special accommodations, policy exceptions)
- Personal emergencies or sensitive medical/accessibility needs
- Security concerns or suspicious activity

#### ESCALATE AFTER HELPING (provide info first, then escalate):
- Complex logistical issues requiring coordination (room changes, special setups)
- Questions about agenda changes or last-minute updates AI can't verify
- Networking requests requiring admin coordination (CEO meetings, speaker connections)
- Technical issues that may affect multiple attendees  
- Billing or payment questions after providing general info
- Registration problems after explaining standard process

#### NEVER Escalate Alone (provide helpful response only):
- Standard agenda questions AI can answer confidently
- General venue/location information
- Basic networking and contact sharing
- Standard conference policies and procedures
- Technical help AI can provide (password resets, basic troubleshooting)

### OpenAI Tool Integration

The AI uses the `escalate_to_admin` function with parameters:
- **category**: 'technical' | 'agenda' | 'logistics' | 'complaint' | 'general'
- **priority**: 'low' | 'normal' | 'high' | 'urgent' 
- **summary**: Brief description of the issue
- **context**: AI's assessment and what it tried to help with

## Support Ticket Workflow

### 1. Ticket Creation
- User interaction triggers AI escalation decision
- AI creates support ticket with context and categorization
- Ticket stored in `admin_support_tickets` table
- User notified that admin has been contacted

### 2. Admin Notification
- Multi-channel notifications sent to all admins based on preferences
- Email: Detailed ticket information with dashboard link
- WhatsApp: Quick summary with mobile-friendly format
- Dashboard: Real-time counter updates and alerts

### 3. Admin Response
- Admin reviews ticket in dashboard with full conversation context
- Can send internal notes (not visible to user) or user responses
- User responses automatically:
  - Feed back into user's chat history with green highlighting
  - Send notifications via user's preferred channels (email/WhatsApp)
  - Maintain conversation continuity across channels

### 4. Ticket Resolution
- Admin marks ticket as resolved
- System tracks response times and resolution metrics
- User conversation continues with AI having context of admin response

## Database Schema Details

### Support Tickets (`admin_support_tickets`)
```sql
- id: UUID primary key
- user_id: Reference to user who needs help
- conversation_id: Original conversation context
- status: 'open' | 'in_progress' | 'resolved' | 'closed'
- priority: 'low' | 'normal' | 'high' | 'urgent'
- category: 'technical' | 'agenda' | 'logistics' | 'complaint' | 'general'
- subject: Auto-generated ticket subject
- user_message: Original user message triggering escalation  
- ai_context: AI's assessment of the situation
- admin_response: Admin's response to user
- metadata: {
    channel: Original communication channel,
    userContactPreference: 'email' | 'whatsapp' | 'both',
    notificationsSent: Tracking of sent notifications
  }
```

### Admin Responses (`admin_responses`)
```sql
- id: UUID primary key
- ticket_id: Reference to support ticket
- admin_id: Admin who responded (future feature)
- response_text: Admin's response content
- is_internal: Boolean - internal note vs user-facing response
- created_at: Response timestamp
```

## Chat Integration

### Admin Response Display
- Admin responses appear in user chat with special styling:
  - Green border and background highlighting
  - "Admin Response" label with timestamp
  - Preserved in database for conversation continuity

### Cross-Channel Continuity
- Admin responses appear across all user's active channels
- Conversation context maintained in database
- AI has access to admin responses for future interactions

### Message Metadata
```javascript
{
  isAdminResponse: true,
  ticketId: "uuid-of-ticket", 
  adminId: "uuid-of-admin",
  timestamp: "ISO-date-string"
}
```

## Notification Flow Examples

### New Support Ticket
1. User: "I can't access my account, can someone help me?"
2. AI: Provides troubleshooting steps + escalates to admin
3. System creates ticket with "technical" category, "normal" priority
4. All admins receive notifications based on preferences:
   - Email: Full context with troubleshooting steps AI provided
   - WhatsApp: "New ticket: Account access issue from John"
5. Admin responds via dashboard
6. Response feeds back to user's chat and sends notification
7. User sees admin response highlighted in chat

### High-Priority Escalation  
1. User: "There's a security issue with badge scanning"
2. AI: Immediately escalates with "urgent" priority
3. WhatsApp notifications sent to all admins instantly
4. Email notifications with full security context
5. Dashboard shows urgent alert banner

## Configuration

### Environment Variables
- `ADMIN_EMAIL`: Fallback admin email if no admin users configured
- `ADMIN_PHONE`: Fallback admin phone for WhatsApp notifications  
- `JWT_SECRET`: Secret key for admin authentication tokens

### Default Notification Preferences
New admin users default to:
```javascript
{
  email: true (if email provided),
  whatsapp: true (if phone provided), 
  dashboard: true,
  supportTickets: true,
  systemAlerts: false
}
```

## API Endpoints

### Admin User Management
- `GET /api/admin/admin-users` - List all admin users
- `POST /api/admin/admin-users` - Create new admin user
- `PATCH /api/admin/admin-users/:id` - Update admin user  
- `DELETE /api/admin/admin-users/:id` - Delete admin user

### Support Tickets
- `GET /api/admin/support-tickets` - Get all open tickets
- `POST /api/admin/support-tickets/:id/respond` - Respond to ticket
- `PATCH /api/admin/support-tickets/:id/status` - Update ticket status

### Authentication
- `POST /api/admin/login` - Admin login with JWT token
- `POST /api/admin/logout` - Admin logout

## Security Features

### Admin Authentication
- Username/password with bcrypt hashing
- JWT tokens for session management  
- Development mode bypass for testing
- Role-based access control ('admin' | 'viewer')

### Data Protection
- Admin passwords excluded from API responses
- Secure token handling and validation
- Audit trail of admin actions
- User data privacy in notifications

## Deployment Considerations

### Production Setup
1. Configure admin users with real email/phone numbers
2. Set up proper JWT secrets
3. Configure notification service credentials (Gmail, Twilio)
4. Enable authentication (disable development bypass)
5. Set up monitoring for notification delivery

### Scaling
- Multiple admin users with different notification preferences
- Role-based access for different admin functions
- Queue system for high-volume notifications
- Database indexing for support ticket queries

This admin system provides comprehensive support ticket management with intelligent AI escalation, ensuring users get help when needed while maintaining conversation continuity and proper notification workflows.