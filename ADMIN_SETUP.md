# Admin Authentication Setup Guide

## Overview
The Conference AI Assistant System includes a secure JWT-based authentication system for administrators with role-based access control.

## Features
- **JWT Authentication**: Secure token-based authentication
- **Role-Based Access**: Admin and Viewer roles
- **Protected Routes**: All admin pages require authentication
- **Session Management**: Persistent login across browser sessions
- **Secure Logout**: Proper token cleanup and session termination

## Setup Instructions

### 1. Create Default Admin User
Run the following command to create the default administrator account:

```bash
npm run create-admin
```

This will create a default admin user with:
- **Username**: `admin`
- **Password**: `admin123`
- **Role**: `admin`

### 2. Access Admin Portal
Navigate to `/admin` in your browser. You'll be redirected to the login page if not authenticated.

### 3. Login with Default Credentials
Use the default credentials to log in:
- Username: `admin`
- Password: `admin123`

### 4. Change Default Password (IMPORTANT!)
After first login, immediately change the default password:
1. Go to Admin Users (`/admin/admin-users`)
2. Edit the admin user
3. Set a new secure password

## Security Features

### Authentication Flow
1. **Login**: Username/password validation with bcrypt hashing
2. **JWT Generation**: 24-hour expiration tokens
3. **Route Protection**: All admin routes require valid JWT
4. **Session Persistence**: Tokens stored in localStorage
5. **Secure Logout**: Token removal and session cleanup

### Password Security
- Passwords are hashed using bcrypt with salt rounds of 12
- Default password must be changed after first login
- Password validation and strength requirements

### Token Security
- JWT tokens expire after 24 hours
- Tokens are stored securely in localStorage
- Automatic logout on token expiration

## User Roles

### Administrator (`admin`)
- Full access to all system features
- User management and role assignment
- System configuration and settings
- Analytics and monitoring access

### Viewer (`viewer`)
- Read-only access to dashboard
- Limited system information
- No modification capabilities

## API Endpoints

### Authentication
- `POST /api/admin/login` - Admin login
- All other admin endpoints require valid JWT token

### Protected Routes
- `/api/admin/dashboard` - Dashboard data
- `/api/admin/users` - User management
- `/api/admin/conversations` - Conversation data
- `/api/admin/allowlists` - Allowlist management
- `/api/admin/agenda` - Agenda management
- `/api/admin/admin-users` - Admin user management

## Environment Variables

Ensure these environment variables are set:

```env
JWT_SECRET=your-secure-jwt-secret-key
NODE_ENV=production  # Remove development bypass
```

## Development vs Production

### Development Mode
- Authentication is bypassed for easier development
- Set `NODE_ENV=development` to enable bypass

### Production Mode
- Full authentication required
- Set `NODE_ENV=production` to enforce security

## Troubleshooting

### Common Issues

1. **"No token provided" error**
   - Ensure you're logged in
   - Check localStorage for adminToken
   - Try logging out and back in

2. **"Invalid token" error**
   - Token may have expired
   - Clear localStorage and login again
   - Check JWT_SECRET environment variable

3. **Login fails**
   - Verify admin user exists in database
   - Check password is correct
   - Ensure bcrypt is working properly

### Reset Admin Access
If you lose admin access:

1. Stop the application
2. Run `npm run create-admin` again
3. Restart the application
4. Login with default credentials
5. Change password immediately

## Best Practices

1. **Change Default Password**: Always change default credentials
2. **Use Strong Passwords**: Implement password strength requirements
3. **Regular Token Rotation**: Consider implementing token refresh
4. **Monitor Access**: Log all admin login attempts
5. **Backup Credentials**: Store admin credentials securely
6. **Role Management**: Use viewer role for read-only access

## Support

For technical support or security concerns, contact the development team.
