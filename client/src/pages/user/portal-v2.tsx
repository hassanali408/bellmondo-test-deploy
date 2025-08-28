import { useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useState } from 'react';
import ChatInterfaceV2 from '@/components/user/ChatInterfaceV2';
import AgendaViewerV2 from '@/components/user/AgendaViewerV2';
import { ProtectedPortal } from '@/components/auth/ProtectedPortal';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, History, Clock, User, Bot, CheckCircle, XCircle, AlertCircle, Mail, Edit, Calendar, MapPin, Users, Sparkles, Zap, Target, TrendingUp, Brain, Mic, Search } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { VoiceModelSelector } from '@/components/user/VoiceModelSelector';
import { SemanticSearch } from '@/components/user/SemanticSearch';
import { Input } from '@/components/ui/input';
import { PortalLayout } from '@/components/layout/PortalLayout';

export default function UserPortalV2() {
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

  // Helper function to format ISO time strings
  const formatTime = (timeString: string) => {
    if (!timeString) return '';
    
    try {
      const date = new Date(timeString);
      if (!isNaN(date.getTime())) {
        return date.toLocaleTimeString('en-US', { 
          hour: 'numeric', 
          minute: '2-digit',
          hour12: true 
        });
      }
      return timeString; // Return original if parsing fails
    } catch (error) {
      return timeString; // Return original if parsing fails
    }
  };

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

  // Fetch agenda data from existing API
  const { data: agendaDays, isLoading: daysLoading } = useQuery<any[]>({
    queryKey: ['/api/agenda/days'],
    queryFn: async () => {
      const response = await fetch('/api/agenda/days');
      if (!response.ok) {
        throw new Error('Failed to fetch agenda days');
      }
      return response.json();
    },
    retry: 1,
    staleTime: 300000, // 5 minutes
  });

  const { data: agendaSessions, isLoading: sessionsLoading } = useQuery<any[]>({
    queryKey: ['/api/agenda/sessions'],
    queryFn: async () => {
      const response = await fetch('/api/agenda/sessions');
      if (!response.ok) {
        throw new Error('Failed to fetch agenda sessions');
      }
      return response.json();
    },
    retry: 1,
    staleTime: 300000, // 5 minutes
  });

  // Get today's sessions
  const todaySessions = agendaSessions?.filter(session => {
    if (!agendaDays || !session.dayId) return false;
    const sessionDay = agendaDays.find(day => day.id === session.dayId);
    if (!sessionDay) return false;
    
    const today = new Date();
    const sessionDate = new Date(sessionDay.date);
    
    return today.toDateString() === sessionDate.toDateString();
  }) || [];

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
        throw new Error(error.message || 'Failed to verify code');
      }
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Contact Verified!",
        description: `Your ${variables.type} has been successfully verified.`,
      });
      setPendingVerification(null);
      setVerificationCode('');
      if (variables.type === 'email') {
        setEditingEmail(false);
        setNewEmail('');
      } else {
        setEditingPhone(false);
        setNewPhone('');
      }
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-lg text-gray-600">Loading your portal...</p>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-pink-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600 mb-4">
            {error?.message || 'Unable to load user data. Please check your link and try again.'}
          </p>
          <Button onClick={() => window.location.href = '/register'}>
            Go to Registration
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ProtectedPortal>
      <PortalLayout title="BellMondo OS V2 - Portal">
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
          {/* Header */}
          <div className="bg-white/80 backdrop-blur-md border-b border-indigo-100 sticky top-0 z-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                    <Sparkles className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                      BellMondo OS V2
                    </h1>
                    <p className="text-sm text-gray-500">Next Generation Conference Assistant</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-4">
                  <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-600">
                    <User className="h-4 w-4" />
                    <span>{user.name || 'Guest User'}</span>
                  </div>
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* Main Content Area */}
              <div className="lg:col-span-2 space-y-6 h-full flex flex-col min-h-[800px]">
                {/* Welcome Card */}
                <Card className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white border-0 shadow-xl">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-bold mb-2">Welcome back, {user.name || 'Guest'}! 👋</h2>
                        <p className="text-indigo-100">Your AI-powered conference experience awaits</p>
                      </div>
                      <div className="hidden sm:block">
                        <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                          <Zap className="h-8 w-8 text-white" />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Main Tabs */}
                <Card className="bg-white/80 backdrop-blur-sm border border-indigo-100 shadow-lg flex-1">
                  <CardHeader className="pb-4">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                      <TabsList className="grid w-full grid-cols-6 bg-indigo-50 p-1">
                        <TabsTrigger 
                          value="chat" 
                          className="flex items-center space-x-2 data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>AI Chat</span>
                        </TabsTrigger>
                        <TabsTrigger 
                          value="agenda" 
                          className="flex items-center space-x-2 data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm"
                        >
                          <Calendar className="h-4 w-4" />
                          <span>Agenda</span>
                        </TabsTrigger>
                        <TabsTrigger 
                          value="history" 
                          className="flex items-center space-x-2 data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm"
                        >
                          <History className="h-4 w-4" />
                          <span>History</span>
                        </TabsTrigger>
                        <TabsTrigger 
                          value="search" 
                          className="flex items-center space-x-2 data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm"
                        >
                          <Search className="h-4 w-4" />
                          <span>Search</span>
                        </TabsTrigger>
                        <TabsTrigger 
                          value="voice" 
                          className="flex items-center space-x-2 data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm"
                        >
                          <Mic className="h-4 w-4" />
                          <span>Voice</span>
                        </TabsTrigger>
                        <TabsTrigger 
                          value="profile" 
                          className="flex items-center space-x-2 data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm"
                        >
                          <User className="h-4 w-4" />
                          <span>Profile</span>
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent value="chat" className="mt-8 flex-1">
                        <ChatInterfaceV2 userId={uuid} userName={user.name} isTestUser={user.isTestUser} />
                      </TabsContent>

                      <TabsContent value="agenda" className="mt-8">
                        <AgendaViewerV2 />
                      </TabsContent>

                      <TabsContent value="history" className="mt-8">
                       <div className="space-y-4">
                         <div className="flex items-center justify-between">
                           <h3 className="text-lg font-semibold text-gray-900">Conversation History</h3>
                           <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                             {conversations?.length || 0} conversations
                           </Badge>
                         </div>
                         
                         {conversationsLoading ? (
                           <div className="text-center py-8">
                             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
                             <p className="mt-2 text-gray-500">Loading conversations...</p>
                           </div>
                         ) : conversations && conversations.length > 0 ? (
                           <div className="space-y-4">
                             {conversations.map((conversation: any) => (
                               <Card key={conversation.id} className="bg-white/60 backdrop-blur-sm border border-indigo-100 hover:shadow-md transition-shadow">
                                 <CardContent className="p-4">
                                   <div className="flex items-start justify-between">
                                     <div className="flex-1">
                                       <div className="flex items-center space-x-2 mb-2">
                                         <Target className="h-4 w-4 text-indigo-600" />
                                         <span className="font-medium text-gray-900">
                                           {conversation.title || 'Untitled Conversation'}
                                         </span>
                                       </div>
                                       <div className="flex items-center space-x-4 text-sm text-gray-500 mb-3">
                                         <span className="flex items-center space-x-1">
                                           <Clock className="h-3 w-3" />
                                           {new Date(conversation.startedAt).toLocaleDateString()}
                                         </span>
                                       </div>
                                       <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                                         {conversation.messages?.length || 0} messages
                                       </Badge>
                                     </div>
                                   </div>
                                   
                                   {conversation.messages && conversation.messages.length > 0 && (
                                     <div className="space-y-3 mt-4">
                                       <div className="text-xs text-gray-500 font-medium">Recent Messages:</div>
                                       <div className="max-h-60 overflow-y-auto border rounded-md bg-gradient-to-r from-indigo-50 to-purple-50 p-3">
                                         {conversation.messages.slice(-5).map((message: any) => (
                                           <div key={message.id} className="mb-3 last:mb-0">
                                             <div className="flex items-center gap-2 mb-1">
                                               {message.direction === 'inbound' ? (
                                                 <User className="h-3 w-3 text-indigo-600 flex-shrink-0" />
                                               ) : (
                                                 <Bot className="h-3 w-3 text-purple-600 flex-shrink-0" />
                                               )}
                                               <span className="text-xs text-gray-500">
                                                 {new Date(message.timestamp).toLocaleTimeString()}
                                               </span>
                                             </div>
                                             <div className="bg-white/80 backdrop-blur-sm rounded-lg p-3 shadow-sm border border-indigo-100">
                                               <div className="text-sm whitespace-pre-wrap break-words">
                                                 {message.content.length > 200 
                                                   ? `${message.content.substring(0, 200)}...` 
                                                   : message.content}
                                               </div>
                                               {message.content.length > 200 && (
                                                 <Button 
                                                   variant="ghost" 
                                                   size="sm" 
                                                   className="mt-2 h-6 text-xs text-indigo-600 hover:bg-indigo-50"
                                                   onClick={() => {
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
                                 </CardContent>
                               </Card>
                             ))}
                           </div>
                         ) : (
                           <div className="text-center py-12">
                             <div className="w-20 h-20 bg-gradient-to-r from-indigo-100 to-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                               <History className="h-10 w-10 text-indigo-400" />
                             </div>
                             <h3 className="text-lg font-medium text-gray-900 mb-2">No conversations yet</h3>
                             <p className="text-gray-500">Start chatting to see your history here</p>
                           </div>
                         )}
                       </div>
                     </TabsContent>
                     <TabsContent value="search" className="mt-4">
                  <SemanticSearch userId={user.uuid} />
                </TabsContent>
                
                <TabsContent value="voice" className="mt-4">
                  <VoiceModelSelector 
                    userId={user.uuid} 
                    onModelChange={(model) => {
                      toast({
                        title: "Voice Model Updated",
                        description: `Voice chat will now use ${model === 'openai' ? 'OpenAI Realtime' : 'ElevenLabs'} for new conversations`,
                      });
                    }}
                  />
                </TabsContent>
                     <TabsContent value="profile" className="mt-8">
                       <div className="space-y-6">
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                           {/* Contact Information */}
                           <Card className="bg-white/60 backdrop-blur-sm border border-indigo-100">
                             <CardHeader>
                               <CardTitle className="flex items-center space-x-2 text-indigo-900">
                                 <Mail className="h-5 w-5" />
                                 <span>Contact Information</span>
                               </CardTitle>
                             </CardHeader>
                             <CardContent className="space-y-4">
                               {/* Email */}
                               <div className="space-y-2">
                                 <Label className="text-sm font-medium text-gray-700">Email</Label>
                                 {editingEmail ? (
                                   <div className="space-y-2">
                                     <Input
                                       type="email"
                                       value={newEmail}
                                       onChange={(e) => setNewEmail(e.target.value)}
                                       placeholder="Enter new email"
                                       className="border-indigo-200 focus:border-indigo-500"
                                     />
                                     <div className="flex space-x-2">
                                       <Button
                                         size="sm"
                                         onClick={() => {
                                           if (newEmail) {
                                             sendVerificationMutation.mutate({ type: 'email', contact: newEmail });
                                           }
                                         }}
                                         disabled={sendVerificationMutation.isPending}
                                         className="bg-green-600 hover:bg-green-700"
                                       >
                                         {sendVerificationMutation.isPending ? 'Sending...' : 'Send Code'}
                                       </Button>
                                       <Button
                                         variant="outline"
                                         size="sm"
                                         onClick={() => {
                                           setEditingEmail(false);
                                           setNewEmail('');
                                         }}
                                       >
                                         Cancel
                                       </Button>
                                     </div>
                                   </div>
                                 ) : (
                                   <div className="flex items-center justify-between">
                                     <span className="text-sm text-gray-900">
                                       {user.email || 'No email set'}
                                     </span>
                                     <Button
                                       variant="ghost"
                                       size="sm"
                                       onClick={() => setEditingEmail(true)}
                                       className="text-indigo-600 hover:bg-indigo-50"
                                     >
                                       <Edit className="h-4 w-4" />
                                     </Button>
                                   </div>
                                 )}
                                 
                                 {pendingVerification === 'email' && (
                                   <div className="space-y-2">
                                     <Input
                                       type="text"
                                       value={verificationCode}
                                       onChange={(e) => setVerificationCode(e.target.value)}
                                       placeholder="Enter verification code"
                                       className="border-indigo-200 focus:border-indigo-500"
                                     />
                                     <div className="flex space-x-2">
                                       <Button
                                         size="sm"
                                         onClick={() => verifyCodeMutation.mutate({ type: 'email', code: verificationCode })}
                                         disabled={verifyCodeMutation.isPending}
                                         className="bg-green-600 hover:bg-green-700"
                                       >
                                         {verifyCodeMutation.isPending ? 'Verifying...' : 'Verify Code'}
                                       </Button>
                                       <Button
                                         variant="outline"
                                         size="sm"
                                         onClick={() => setPendingVerification(null)}
                                       >
                                         Cancel
                                       </Button>
                                     </div>
                                   </div>
                                 )}
                               </div>

                               {/* Phone */}
                               <div className="space-y-2">
                                 <Label className="text-sm font-medium text-gray-700">Phone (WhatsApp)</Label>
                                 {editingPhone ? (
                                   <div className="space-y-2">
                                     <Input
                                       type="tel"
                                       value={newPhone}
                                       onChange={(e) => setNewPhone(e.target.value)}
                                       placeholder="Enter new phone number"
                                       className="border-indigo-200 focus:border-indigo-500"
                                     />
                                     <div className="flex space-x-2">
                                       <Button
                                         size="sm"
                                         onClick={() => {
                                           if (newPhone) {
                                             sendVerificationMutation.mutate({ type: 'phone', contact: newPhone });
                                           }
                                         }}
                                         disabled={sendVerificationMutation.isPending}
                                         className="bg-green-600 hover:bg-green-700"
                                       >
                                         {sendVerificationMutation.isPending ? 'Sending...' : 'Send Code'}
                                       </Button>
                                       <Button
                                         variant="outline"
                                         size="sm"
                                         onClick={() => {
                                           setEditingPhone(false);
                                           setNewPhone('');
                                         }}
                                       >
                                         Cancel
                                       </Button>
                                     </div>
                                   </div>
                                 ) : (
                                   <div className="flex items-center justify-between">
                                     <span className="text-sm text-gray-900">
                                       {user.phone || 'No phone set'}
                                     </span>
                                     <Button
                                       variant="ghost"
                                       size="sm"
                                       onClick={() => setEditingPhone(true)}
                                       className="text-indigo-600 hover:bg-indigo-50"
                                     >
                                       <Edit className="h-4 w-4" />
                                     </Button>
                                   </div>
                                 )}
                                 
                                 {pendingVerification === 'phone' && (
                                   <div className="space-y-2">
                                     <Input
                                       type="text"
                                       value={verificationCode}
                                       onChange={(e) => setVerificationCode(e.target.value)}
                                       placeholder="Enter verification code"
                                       className="border-indigo-200 focus:border-indigo-500"
                                     />
                                     <div className="flex space-x-2">
                                       <Button
                                         size="sm"
                                         onClick={() => verifyCodeMutation.mutate({ type: 'phone', code: verificationCode })}
                                         disabled={verifyCodeMutation.isPending}
                                         className="bg-green-600 hover:bg-green-700"
                                       >
                                         {verifyCodeMutation.isPending ? 'Verifying...' : 'Verify Code'}
                                       </Button>
                                       <Button
                                         variant="outline"
                                         size="sm"
                                         onClick={() => setPendingVerification(null)}
                                       >
                                         Cancel
                                       </Button>
                                     </div>
                                   </div>
                                 )}
                               </div>
                             </CardContent>
                           </Card>

                           {/* User Stats */}
                           <Card className="bg-white/60 backdrop-blur-sm border border-indigo-100">
                             <CardHeader>
                               <CardTitle className="flex items-center space-x-2 text-indigo-900">
                                 <TrendingUp className="h-5 w-5" />
                                 <span>Your Stats</span>
                               </CardTitle>
                             </CardHeader>
                             <CardContent className="space-y-4">
                               <div className="grid grid-cols-2 gap-4">
                                 <div className="text-center p-3 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg">
                                   <div className="text-2xl font-bold text-indigo-600">
                                     {conversations?.length || 0}
                                   </div>
                                   <div className="text-xs text-gray-600">Conversations</div>
                                 </div>
                                 <div className="text-center p-3 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg">
                                   <div className="text-2xl font-bold text-purple-600">
                                     {conversations?.reduce((total: number, conv: any) => total + (conv.messages?.length || 0), 0) || 0}
                                   </div>
                                   <div className="text-xs text-gray-600">Total Messages</div>
                                 </div>
                               </div>
                               <div className="pt-2">
                                 <div className="text-xs text-gray-500 text-center">
                                   Member since {new Date(user.createdAt || Date.now()).toLocaleDateString()}
                                 </div>
                               </div>
                             </CardContent>
                           </Card>
                         </div>
                       </div>
                     </TabsContent>
                    </Tabs>
                  </CardHeader>
                </Card>
              </div>

              {/* Sidebar */}
              <div className="space-y-6 h-full flex flex-col min-h-[800px]">
            {/* Today's Agenda */}
            <Card className="bg-white/80 backdrop-blur-sm border border-indigo-100 shadow-lg">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2 text-indigo-900">
                  <Calendar className="h-5 w-5" />
                  <span>Today's Agenda</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(daysLoading || sessionsLoading) ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                    <span className="ml-2 text-sm text-gray-500">Loading agenda...</span>
                  </div>
                ) : todaySessions && todaySessions.length > 0 ? (
                  <div className="space-y-4">
                    {todaySessions.map((session: any, index: number) => (
                      <div key={session.id || index} className="flex items-start space-x-3">
                        <div className={`w-3 h-3 rounded-full mt-2 ${
                          session.sessionType === 'keynote' ? 'bg-gradient-to-r from-green-400 to-emerald-500' :
                          session.sessionType === 'workshop' ? 'bg-gradient-to-r from-blue-400 to-indigo-500' :
                          session.sessionType === 'panel' ? 'bg-gradient-to-r from-purple-400 to-pink-500' :
                          'bg-gradient-to-r from-gray-400 to-gray-500'
                        }`}></div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {session.title || 'Untitled Session'}
                          </p>
                          <div className="flex items-center space-x-2 text-xs text-gray-500 mt-1">
                            <Clock className="h-3 w-3 flex-shrink-0" />
                            <span>{formatTime(session.startTime)} - {formatTime(session.endTime)}</span>
                          </div>
                          {session.speaker && (
                            <p className="text-xs text-gray-500 mt-1">
                              {session.speaker}
                            </p>
                          )}
                          {session.location && (
                            <div className="flex items-center space-x-1 text-xs text-gray-500 mt-1">
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate">{session.location}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <Calendar className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">No agenda for today</p>
                    <p className="text-xs text-gray-400 mt-1">Check back later for updates</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Smart AI Features */}
            <Card className="bg-gradient-to-r from-indigo-500 to-indigo-600 text-white border-0 shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2">
                  <Brain className="h-5 w-5" />
                  <span>Smart AI Features</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <span>Context Awareness</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <span>Multi-language Support</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <span>Personalized Responses</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                  <span>Learning & Adaptation</span>
                </div>
              </CardContent>
            </Card>

            {/* Real-time Chat Status */}
            <Card className="bg-gradient-to-r from-green-500 to-emerald-600 text-white border-0 shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2">
                  <MessageCircle className="h-5 w-5" />
                  <span>Real-time Chat</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Connection Status</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                    <span className="text-xs">Live</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Response Time</span>
                  <span className="text-xs">~2.3s</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Active Users</span>
                  <span className="text-xs">1,247</span>
                </div>
                <div className="pt-2">
                  <div className="w-full bg-white/20 rounded-full h-2">
                    <div className="bg-white h-2 rounded-full" style={{ width: '85%' }}></div>
                  </div>
                  <div className="text-xs text-center mt-1">85% Performance</div>
                </div>
              </CardContent>
            </Card>

            {/* Voice & AI Capabilities */}
            <Card className="bg-gradient-to-r from-purple-500 to-pink-600 text-white border-0 shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2">
                  <Mic className="h-5 w-5" />
                  <span>Voice & AI</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-pink-300 rounded-full"></div>
                  <span>Speech Recognition</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-pink-300 rounded-full"></div>
                  <span>Natural Language Processing</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-pink-300 rounded-full"></div>
                  <span>Emotion Detection</span>
                </div>
                <div className="flex items-center space-x-2 text-sm">
                  <div className="w-2 h-2 bg-pink-300 rounded-full"></div>
                  <span>Multi-modal Input</span>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="bg-gradient-to-r from-blue-500 to-cyan-600 text-white border-0 shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2">
                  <Zap className="h-5 w-5" />
                  <span>Quick Actions</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  variant="secondary" 
                  className="w-full bg-white/20 hover:bg-white/30 text-white border-white/30"
                  onClick={() => setActiveTab('chat')}
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  Start New Chat
                </Button>
                <Button 
                  variant="secondary" 
                  className="w-full bg-white/20 hover:bg-white/30 text-white border-white/30"
                  onClick={() => setActiveTab('history')}
                >
                  <History className="h-4 w-4 mr-2" />
                  View History
                </Button>
                <Button 
                  variant="secondary" 
                  className="w-full bg-white/20 hover:bg-white/30 text-white border-white/30"
                  onClick={() => setActiveTab('profile')}
                >
                  <User className="h-4 w-4 mr-2" />
                  Profile
                </Button>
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
