import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Message {
  id: string;
  content: string;
  direction: 'inbound' | 'outbound';
  timestamp: string;
  tokenUsage?: number;
}

interface Conversation {
  id: string;
  userId: string;
  userEmail?: string;
  userPhone?: string;
  channel: string;
  status: string;
  startedAt: string;
  lastMessage?: string;
  messageCount?: number;
}

export default function AdminConversations() {
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch conversations
  const { data: conversations = [], isLoading: conversationsLoading, refetch } = useQuery({
    queryKey: ['/api/admin/conversations', { status: statusFilter, channel: channelFilter, search: searchQuery }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (channelFilter !== 'all') params.set('channel', channelFilter);
      if (searchQuery) params.set('search', searchQuery);
      
      const response = await fetch(`/api/admin/conversations?${params}`);
      if (!response.ok) throw new Error('Failed to fetch conversations');
      return response.json();
    }
  });

  // Fetch conversation details
  const { data: conversationDetails, isLoading: detailsLoading } = useQuery({
    queryKey: ['/api/admin/conversations', selectedConversation],
    queryFn: async () => {
      if (!selectedConversation) return null;
      const response = await fetch(`/api/admin/conversations/${selectedConversation}`);
      if (!response.ok) throw new Error('Failed to fetch conversation details');
      return response.json();
    },
    enabled: !!selectedConversation
  });

  const getChannelInfo = (channel: string) => {
    const channelMap: Record<string, { name: string; icon: string; color: string }> = {
      'web_text': { name: 'Web Chat', icon: 'fas fa-comments', color: 'bg-blue-100 text-blue-800' },
      'web_voice': { name: 'Web Voice', icon: 'fas fa-microphone', color: 'bg-purple-100 text-purple-800' },
      'whatsapp_text': { name: 'WhatsApp', icon: 'fab fa-whatsapp', color: 'bg-green-100 text-green-800' },
      'whatsapp_voice': { name: 'WhatsApp Voice', icon: 'fab fa-whatsapp', color: 'bg-green-100 text-green-800' },
      'twilio_voice': { name: 'Twilio Voice', icon: 'fas fa-phone', color: 'bg-indigo-100 text-indigo-800' }
    };
    return channelMap[channel] || { name: channel, icon: 'fas fa-circle', color: 'bg-gray-100 text-gray-800' };
  };

  const getStatusInfo = (status: string) => {
    const statusMap: Record<string, { label: string; color: string }> = {
      'active': { label: 'Active', color: 'bg-green-100 text-green-800' },
      'completed': { label: 'Completed', color: 'bg-gray-100 text-gray-800' },
      'failed': { label: 'Failed', color: 'bg-red-100 text-red-800' }
    };
    return statusMap[status] || { label: status, color: 'bg-gray-100 text-gray-800' };
  };

  const formatTimeAgo = (timestamp: string) => {
    const now = new Date().getTime();
    const time = new Date(timestamp).getTime();
    const diff = Math.floor((now - time) / 1000 / 60); // minutes
    
    if (diff < 1) return 'just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return `${Math.floor(diff / 1440)}d ago`;
  };

  const formatDateTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getUserDisplay = (conversation: Conversation) => {
    return conversation.userEmail || conversation.userPhone || `User ${conversation.userId.slice(-6)}`;
  };

  const filteredConversations = conversations.filter((conv: Conversation) => {
    if (statusFilter !== 'all' && conv.status !== statusFilter) return false;
    if (channelFilter !== 'all' && conv.channel !== channelFilter) return false;
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase();
      const userDisplay = getUserDisplay(conv).toLowerCase();
      const lastMessage = (conv.lastMessage || '').toLowerCase();
      if (!userDisplay.includes(searchLower) && !lastMessage.includes(searchLower)) return false;
    }
    return true;
  });

  return (
    <AdminLayout 
      title="Conversations Management" 
      description="Monitor and manage all conference assistant conversations"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Conversations List */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-2 sm:space-y-0">
                <span>Conversations</span>
                <Button variant="outline" size="sm" onClick={() => refetch()}>
                  <i className="fas fa-refresh mr-2"></i>
                  Refresh
                </Button>
              </CardTitle>
              <div className="space-y-2">
                <Input
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={channelFilter} onValueChange={setChannelFilter}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Channels</SelectItem>
                      <SelectItem value="web_text">Web Chat</SelectItem>
                      <SelectItem value="web_voice">Web Voice</SelectItem>
                      <SelectItem value="whatsapp_text">WhatsApp</SelectItem>
                      <SelectItem value="whatsapp_voice">WhatsApp Voice</SelectItem>
                      <SelectItem value="twilio_voice">Twilio Voice</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                {conversationsLoading ? (
                  <div className="p-4 text-center">Loading conversations...</div>
                ) : filteredConversations.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    No conversations found
                  </div>
                ) : (
                  <div className="space-y-2 p-4">
                    {filteredConversations.map((conversation: Conversation) => {
                      const channelInfo = getChannelInfo(conversation.channel);
                      const statusInfo = getStatusInfo(conversation.status);
                      const isSelected = selectedConversation === conversation.id;
                      
                      return (
                        <div
                          key={conversation.id}
                          className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
                          }`}
                          onClick={() => setSelectedConversation(conversation.id)}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <i className={`${channelInfo.icon} text-xs`}></i>
                              <span className="text-sm font-medium">
                                {getUserDisplay(conversation)}
                              </span>
                            </div>
                            <Badge className={statusInfo.color} variant="secondary">
                              {statusInfo.label}
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground mb-1">
                            {channelInfo.name} • {formatTimeAgo(conversation.startedAt)}
                          </div>
                          {conversation.lastMessage && (
                            <div className="text-sm text-gray-600 truncate">
                              {conversation.lastMessage.split(' ').slice(0, 5).join(' ')}
                              {conversation.lastMessage.split(' ').length > 5 && '...'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Conversation Details */}
        <div className="lg:col-span-2">
          {!selectedConversation ? (
            <Card>
              <CardContent className="p-8 text-center">
                <i className="fas fa-comments text-4xl text-gray-300 mb-4"></i>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Select a Conversation</h3>
                <p className="text-gray-500">Choose a conversation from the list to view details and messages</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Conversation Header */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedConversation(null)}
                      >
                        <i className="fas fa-arrow-left mr-2"></i>
                        Back
                      </Button>
                      <div>
                        <h3 className="text-lg font-semibold">
                          {conversationDetails?.userEmail || conversationDetails?.userPhone || `User ${selectedConversation.slice(-6)}`}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {conversationDetails && getChannelInfo(conversationDetails.channel).name} • 
                          Started {conversationDetails && formatDateTime(conversationDetails.startedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {conversationDetails && (
                        <Badge className={getStatusInfo(conversationDetails.status).color} variant="secondary">
                          {getStatusInfo(conversationDetails.status).label}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>

              {/* Messages */}
              <Card>
                <CardHeader>
                  <CardTitle>Messages</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[500px]">
                    {detailsLoading ? (
                      <div className="text-center py-8">Loading messages...</div>
                    ) : !conversationDetails?.messages?.length ? (
                      <div className="text-center py-8 text-muted-foreground">
                        No messages in this conversation
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {conversationDetails.messages.map((message: Message) => (
                          <div
                            key={message.id}
                            className={`flex ${message.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[70%] p-3 rounded-lg ${
                                message.direction === 'outbound'
                                  ? 'bg-blue-500 text-white'
                                  : 'bg-gray-100 text-gray-900'
                              }`}
                            >
                              <p className="text-sm">{message.content}</p>
                              <div className={`flex items-center justify-between mt-2 text-xs ${
                                message.direction === 'outbound' ? 'text-blue-100' : 'text-gray-500'
                              }`}>
                                <span>{formatDateTime(message.timestamp)}</span>
                                {message.tokenUsage && (
                                  <span className="flex items-center">
                                    <i className="fas fa-coins mr-1"></i>
                                    {message.tokenUsage} tokens
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}