import { useState, useEffect } from 'react';
import { useParams } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Lock, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ProtectedPortalProps {
  children: React.ReactNode;
}

interface SessionData {
  userId: string;
  uuid: string;
  sessionId: string;
  requiresPasswordChange: boolean;
  expiresAt: string;
}

export function ProtectedPortal({ children }: ProtectedPortalProps) {
  const { uuid } = useParams<{ uuid: string }>();
  const [authenticated, setAuthenticated] = useState(false);
  const [requiresPasswordChange, setRequiresPasswordChange] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [sessionExpiring, setSessionExpiring] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    checkAuthentication();
    
    // Set up session monitoring
    const sessionCheckInterval = setInterval(checkSessionStatus, 60000); // Check every minute
    const expiryCheckInterval = setInterval(checkSessionExpiry, 30000); // Check every 30 seconds
    
    return () => {
      clearInterval(sessionCheckInterval);
      clearInterval(expiryCheckInterval);
    };
  }, []);

  const checkAuthentication = async () => {
    const token = localStorage.getItem('portalToken');
    const sessionId = localStorage.getItem('portalSessionId');
    
    if (!token || !sessionId) {
      setLoading(false);
      return;
    }

    try {
      // Validate session against database
      const response = await fetch('/api/portal/validate-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId })
      });
      
      if (response.ok) {
        const data = await response.json();
        setAuthenticated(true);
        setRequiresPasswordChange(data.session.requiresPasswordChange);
        setSessionData({
          userId: data.session.userId,
          uuid: data.session.uuid,
          sessionId: sessionId,
          requiresPasswordChange: data.session.requiresPasswordChange,
          expiresAt: data.session.expiresAt
        });
        
        // Check if session is expiring soon
        checkSessionExpiry();
      } else {
        // Session invalid, clear storage
        clearSessionData();
        toast({
          title: "Session Expired",
          description: "Please log in again to continue.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      clearSessionData();
    } finally {
      setLoading(false);
    }
  };

  const checkSessionStatus = async () => {
    if (!sessionData?.sessionId) return;
    
    try {
      const response = await fetch('/api/portal/validate-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionData.sessionId })
      });
      
      if (!response.ok) {
        // Session is no longer valid
        clearSessionData();
        setAuthenticated(false);
        toast({
          title: "Session Expired",
          description: "Your session has expired. Please log in again.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Session status check failed:', error);
    }
  };

  const checkSessionExpiry = () => {
    if (!sessionData?.expiresAt) return;
    
    const now = new Date();
    const expiresAt = new Date(sessionData.expiresAt);
    const timeUntilExpiry = expiresAt.getTime() - now.getTime();
    const minutesUntilExpiry = Math.floor(timeUntilExpiry / (1000 * 60));
    
    if (minutesUntilExpiry <= 0) {
      // Session has expired
      clearSessionData();
      setAuthenticated(false);
      toast({
        title: "Session Expired",
        description: "Your session has expired. Please log in again.",
        variant: "destructive"
      });
    } else if (minutesUntilExpiry <= 15) {
      // Session expiring soon - show warning
      setSessionExpiring(true);
              toast({
          title: "Session Expiring Soon",
          description: `Your session will expire in ${minutesUntilExpiry} minutes.`,
          variant: "default"
        });
    } else {
      setSessionExpiring(false);
    }
  };

  const refreshSession = async () => {
    if (!sessionData?.sessionId) return;
    
    try {
      const response = await fetch('/api/portal/refresh-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionData.sessionId })
      });
      
      if (response.ok) {
        const data = await response.json();
        setSessionData(prev => prev ? {
          ...prev,
          expiresAt: data.expiresAt
        } : null);
        setSessionExpiring(false);
        toast({
          title: "Session Refreshed",
          description: "Your session has been extended.",
        });
      } else {
        // Session refresh failed, might be expired
        checkSessionStatus();
      }
    } catch (error) {
      console.error('Session refresh failed:', error);
      checkSessionStatus();
    }
  };

  const clearSessionData = () => {
    localStorage.removeItem('portalToken');
    localStorage.removeItem('portalSessionId');
    setAuthenticated(false);
    setSessionData(null);
    setSessionExpiring(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    try {
      const response = await fetch('/api/portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid, password })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        localStorage.setItem('portalToken', data.token);
        localStorage.setItem('portalSessionId', data.sessionId);
        setAuthenticated(true);
        setRequiresPasswordChange(data.requiresPasswordChange);
        setSessionData({
          userId: data.userId,
          uuid: data.uuid,
          sessionId: data.sessionId,
          requiresPasswordChange: data.requiresPasswordChange,
          expiresAt: data.expiresAt
        });
        toast({
          title: "Login Successful",
          description: "Welcome to your portal!",
        });
      } else {
        setError(data.message || 'Login failed');
      }
    } catch (error) {
      setError('Network error. Please try again.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    const formData = new FormData(e.target as HTMLFormElement);
    const currentPassword = formData.get('currentPassword') as string;
    const newPassword = formData.get('newPassword') as string;
    const confirmPassword = formData.get('confirmPassword') as string;
    
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }
    
    try {
      const token = localStorage.getItem('portalToken');
      const response = await fetch('/api/portal/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          currentPassword, 
          newPassword, 
          token 
        })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setRequiresPasswordChange(false);
        setSessionData(prev => prev ? {
          ...prev,
          requiresPasswordChange: false
        } : null);
        toast({
          title: "Password Changed",
          description: "Your password has been updated successfully.",
        });
      } else {
        setError(data.message || 'Failed to change password');
      }
    } catch (error) {
      setError('Network error. Please try again.');
    }
  };

  const handleLogout = async () => {
    if (sessionData?.sessionId) {
      try {
        await fetch('/api/portal/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: sessionData.sessionId })
        });
      } catch (error) {
        console.error('Logout error:', error);
      }
    }
    clearSessionData();
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out.",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4">
              <Lock className="h-6 w-6 text-blue-600" />
            </div>
            <CardTitle>Portal Access</CardTitle>
            <p className="text-sm text-gray-600">
              Enter your password to access your conference portal
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              <Button type="submit" className="w-full">
                Access Portal
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (requiresPasswordChange) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center mb-4">
              <Lock className="h-6 w-6 text-yellow-600" />
            </div>
            <CardTitle>Change Your Password</CardTitle>
            <p className="text-sm text-gray-600">
              For security, please change your initial password
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  placeholder="Enter current password"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  placeholder="Enter new password"
                  required
                />
                <p className="text-xs text-gray-500">
                  Must be at least 8 characters with uppercase, lowercase, number, and special character
                </p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="Confirm new password"
                  required
                />
              </div>
              
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              <Button type="submit" className="w-full">
                Change Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
