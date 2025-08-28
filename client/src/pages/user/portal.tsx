import { useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useState } from 'react';
import ChatInterface from '@/components/user/ChatInterface';
import AgendaViewer from '@/components/user/AgendaViewer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, History, Clock, User, Bot, CheckCircle, XCircle, AlertCircle, Mail, Edit, Calendar, MapPin, Users } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { ProtectedPortal } from '@/components/auth/ProtectedPortal';

export default function UserPortal() {
  const { uuid } = useParams<{ uuid: string }>();
  const [activeTab, setActiveTab] = useState('chat');
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [pendingVerification, setPendingVerification] = useState<'email' | 'phone' | null>(null);
  const [chatKey, setChatKey] = useState('chat-key'); // Key to persist chat state
  const { toast } = useToast();

  const { data: user, isLoading, error } = useQuery<any>({
    queryKey: [`/api/users/${uuid}`],
    queryFn: async () => {
      const response = await fetch(`/api/users/${uuid}`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Failed to fetch user data');
      }
      return response.json();
    },
    enabled: !!uuid,
    retry: 1,
    staleTime: 30000, // 30 seconds
  });

  const { data: conversations, isLoading: conversationsLoading } = useQuery<any[]>({
    queryKey: [`/api/users/${uuid}/conversations`],
    queryFn: async () => {
      const response = await fetch(`/api/users/${uuid}/conversations`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Failed to fetch conversations');
      }
      return response.json();
    },
    enabled: !!uuid && activeTab === 'history',
    retry: 1,
    staleTime: 10000, // 10 seconds
  });

  // Mutation for sending verification codes
  const sendVerificationMutation = useMutation({
    mutationFn: async ({ type, contact }: { type: 'email' | 'phone', contact: string }) => {
      const response = await fetch(`/api/users/${uuid}/send-verification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, contact })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to send verification code');
      }
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Verification Code Sent",
        description: `Check your ${variables.type === 'email' ? 'email' : 'WhatsApp'} for the verification code.`,
      });
      setPendingVerification(variables.type);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send verification code",
        variant: "destructive",
      });
    }
  });

  // Mutation for verifying codes
  const verifyCodeMutation = useMutation({
    mutationFn: async ({ type, code }: { type: 'email' | 'phone', code: string }) => {
      const response = await fetch(`/api/users/${uuid}/verify-contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, code })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to verify contact');
      }
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Verification Successful",
        description: `Your ${variables.type === 'email' ? 'email' : 'phone number'} has been verified.`,
      });
      setPendingVerification(null);
      setVerificationCode('');
      setEditingEmail(false);
      setEditingPhone(false);
      // Refetch user data to update verification status
      queryClient.invalidateQueries({ queryKey: [`/api/users/${uuid}`] });
    },
    onError: (error: any) => {
      toast({
        title: "Verification Failed",
        description: error.message || "Invalid verification code",
        variant: "destructive",
      });
    }
  });

  const handleSendVerification = (type: 'email' | 'phone') => {
    const contact = type === 'email' ? (newEmail || user?.email) : (newPhone || user?.phone);
    if (!contact) {
      toast({
        title: "Error",
        description: `Please enter a valid ${type === 'email' ? 'email address' : 'phone number'}`,
        variant: "destructive",
      });
      return;
    }
    sendVerificationMutation.mutate({ type, contact });
  };

  const handleVerifyCode = (type: 'email' | 'phone') => {
    if (!verificationCode.trim()) {
      toast({
        title: "Error",
        description: "Please enter the verification code",
        variant: "destructive",
      });
      return;
    }
    verifyCodeMutation.mutate({ type, code: verificationCode });
  };

  console.log('Portal loading state:', { isLoading, error, user, uuid });

  // Add some debug rendering
  if (isLoading) {
    console.log('Rendering loading state...');
  }
  if (user) {
    console.log('Rendering portal with user:', user.name);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your portal...</p>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-exclamation-triangle text-red-600 text-2xl"></i>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Access Denied</h2>
            <p className="text-gray-600">This portal link is invalid or has expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <ProtectedPortal>
      <PortalLayout title="Bellmondo Summit 2025 - Portal">
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <i className="fas fa-robot text-white text-sm sm:text-lg"></i>
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-xl font-semibold text-gray-900 truncate">Bellmondo Summit 2025</h1>
                <p className="text-xs sm:text-sm text-gray-500 hidden sm:block">AI Conference Assistant</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 sm:space-x-4">
              <span className="text-xs sm:text-sm text-gray-600 hidden sm:block">Welcome, {user.name || 'Guest'}</span>
              <button className="text-gray-400 hover:text-gray-600 p-2">
                <i className="fas fa-cog text-sm sm:text-base"></i>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Verification Status Alert */}
        {(!user.emailVerified || !user.phoneVerified) && (
          <Alert className="mb-4 sm:mb-6 border-yellow-200 bg-yellow-50">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Complete Your Verification</AlertTitle>
            <AlertDescription className="mt-2">
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  <span>Email: </span>
                  <Badge variant={user.emailVerified ? "default" : "secondary"}>
                    {user.emailVerified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp: </span>
                  <Badge variant={user.phoneVerified ? "default" : "secondary"}>
                    {user.phoneVerified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                {!user.emailVerified && (
                  <Dialog open={editingEmail} onOpenChange={setEditingEmail}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline">Verify Email</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Verify Email Address</DialogTitle>
                        <DialogDescription>
                          Update your email address and verify it to receive notifications.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="email">Email Address</Label>
                          <Input
                            id="email"
                            type="email"
                            value={newEmail || user.email}
                            onChange={(e) => setNewEmail(e.target.value)}
                            placeholder="Enter your email address"
                          />
                        </div>
                        {pendingVerification === 'email' && (
                          <div>
                            <Label htmlFor="code">Verification Code</Label>
                            <Input
                              id="code"
                              value={verificationCode}
                              onChange={(e) => setVerificationCode(e.target.value)}
                              placeholder="Enter verification code"
                            />
                          </div>
                        )}
                      </div>
                      <DialogFooter>
                        {pendingVerification === 'email' ? (
                          <Button onClick={() => handleVerifyCode('email')}>
                            Verify Code
                          </Button>
                        ) : (
                          <Button onClick={() => handleSendVerification('email')}>
                            Send Verification Code
                          </Button>
                        )}
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
                {!user.phoneVerified && (
                  <Dialog open={editingPhone} onOpenChange={setEditingPhone}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline">Verify WhatsApp</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Verify WhatsApp Number</DialogTitle>
                        <DialogDescription>
                          Update your phone number and verify it to receive WhatsApp notifications.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="phone">Phone Number</Label>
                          <Input
                            id="phone"
                            type="tel"
                            value={newPhone || user.phone}
                            onChange={(e) => setNewPhone(e.target.value)}
                            placeholder="Enter your phone number"
                          />
                        </div>
                        {pendingVerification === 'phone' && (
                          <div>
                            <Label htmlFor="code">Verification Code</Label>
                            <Input
                              id="code"
                              value={verificationCode}
                              onChange={(e) => setVerificationCode(e.target.value)}
                              placeholder="Enter verification code from WhatsApp"
                            />
                          </div>
                        )}
                      </div>
                      <DialogFooter>
                        {pendingVerification === 'phone' ? (
                          <Button onClick={() => handleVerifyCode('phone')}>
                            Verify Code
                          </Button>
                        ) : (
                          <Button onClick={() => handleSendVerification('phone')}>
                            Send Verification Code
                          </Button>
                        )}
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Chat & History Interface */}
          <div className="lg:col-span-2 order-2 lg:order-1">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="chat" className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" />
                  Chat
                </TabsTrigger>
                <TabsTrigger value="agenda" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Agenda
                </TabsTrigger>
                <TabsTrigger value="history" className="flex items-center gap-2">
                  <History className="h-4 w-4" />
                  History
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="chat" className="mt-4">
                <ChatInterface 
                  userId={user.uuid} 
                  userName={user.name || undefined} 
                  isTestUser={user.isTestUser || false} 
                />
              </TabsContent>
              
              <TabsContent value="agenda" className="mt-4">
                <AgendaViewer />
              </TabsContent>
              
              <TabsContent value="history" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <History className="h-5 w-5" />
                      Conversation History
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {conversationsLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      </div>
                    ) : conversations && conversations.length > 0 ? (
                      <div className="space-y-4 max-h-96 overflow-y-auto">
                        {conversations.map((conversation) => (
                          <div key={conversation.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Badge variant={conversation.status === 'active' ? 'default' : 'secondary'}>
                                  {conversation.channel.replace('_', ' ')}
                                </Badge>
                                <span className="text-sm text-gray-500 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {new Date(conversation.startedAt).toLocaleDateString()}
                                </span>
                              </div>
                              <Badge variant="outline">
                                {conversation.messages?.length || 0} messages
                              </Badge>
                            </div>
                            
                            {conversation.messages && conversation.messages.length > 0 && (
                              <div className="space-y-3 mt-4">
                                <div className="text-xs text-gray-500 font-medium">Recent Messages:</div>
                                <div className="max-h-60 overflow-y-auto border rounded-md bg-gray-50 p-3">
                                  {conversation.messages.slice(-5).map((message: any) => (
                                    <div key={message.id} className="mb-3 last:mb-0">
                                      <div className="flex items-center gap-2 mb-1">
                                        {message.direction === 'inbound' ? (
                                          <User className="h-3 w-3 text-blue-600 flex-shrink-0" />
                                        ) : (
                                          <Bot className="h-3 w-3 text-green-600 flex-shrink-0" />
                                        )}
                                        <span className="text-xs text-gray-500">
                                          {new Date(message.timestamp).toLocaleTimeString()}
                                        </span>
                                      </div>
                                      <div className="bg-white rounded-lg p-3 shadow-sm border">
                                        <div className="text-sm whitespace-pre-wrap break-words">
                                          {message.content.length > 200 
                                            ? `${message.content.substring(0, 200)}...` 
                                            : message.content}
                                        </div>
                                        {message.content.length > 200 && (
                                          <Button 
                                            variant="ghost" 
                                            size="sm" 
                                            className="mt-2 h-6 text-xs text-blue-600"
                                            onClick={() => {
                                              // Expand full message in a dialog
                                              alert(message.content);
                                            }}
                                          >
                                            Show full message
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <History className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                        <p>No conversations yet</p>
                        <p className="text-sm">Start chatting to see your history here</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="space-y-4 sm:space-y-6 order-1 lg:order-2">
            {/* Today's Agenda */}
            <Card>
              <CardHeader>
                <CardTitle>Today's Agenda</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Opening Keynote</p>
                      <p className="text-xs text-gray-500">9:00 AM - Dr. Jane Doe</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">AI in Healthcare</p>
                      <p className="text-xs text-gray-500">11:00 AM - Dr. Smith</p>
                    </div>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-gray-300 rounded-full mt-2"></div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Networking Lunch</p>
                      <p className="text-xs text-gray-500">12:30 PM - Main Hall</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>


          </div>
        </div>
      </div>
    </div>
        </PortalLayout>
      </ProtectedPortal>
    );
}
