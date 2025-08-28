import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bug, Mail, MessageCircle, Send, Loader2 } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import SimpleDebugPanel from './SimpleDebugPanel';

interface Message {
  id: string;
  content: string;
  direction: 'inbound' | 'outbound';
  timestamp: Date;
  channel?: string;
  debug?: any;
  communicationSent?: any;
  metadata?: any;
}

interface SimpleChatInterfaceProps {
  userId: string;
  userName?: string;
  isTestUser?: boolean;
}

export default function SimpleChatInterface({ userId, userName, isTestUser = false }: SimpleChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [lastDebugInfo, setLastDebugInfo] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load conversation history from database on component mount
  useEffect(() => {
    async function loadMessages() {
      try {
        const response = await fetch(`/api/users/${userId}/messages?t=${Date.now()}`);
        if (response.ok) {
          const dbMessages = await response.json();
          
          if (dbMessages.length > 0) {
            const formattedMessages = dbMessages.map((msg: any) => ({
              ...msg,
              timestamp: new Date(msg.timestamp)
            }));
            setMessages(formattedMessages);
          } else {
            // No conversation history, show welcome message
            setMessages([{
              id: '1',
              content: `Hello${userName ? ` ${userName}` : ''}! I'm your conference assistant. I can help you with session information, networking opportunities, and answer any questions about the event. How can I assist you today?`,
              direction: 'outbound' as const,
              timestamp: new Date(),
            }]);
          }
        } else {
          console.error('Failed to load messages:', response.statusText);
          // Fallback to welcome message
          setMessages([{
            id: '1',
            content: `Hello${userName ? ` ${userName}` : ''}! I'm your conference assistant. I can help you with session information, networking opportunities, and answer any questions about the event. How can I assist you today?`,
            direction: 'outbound' as const,
            timestamp: new Date(),
          }]);
        }
      } catch (error) {
        console.error('Error loading messages:', error);
        // Fallback to welcome message
        setMessages([{
          id: '1',
          content: `Hello${userName ? ` ${userName}` : ''}! I'm your conference assistant. I can help you with session information, networking opportunities, and answer any questions about the event. How can I assist you today?`,
          direction: 'outbound' as const,
          timestamp: new Date(),
        }]);
      } finally {
        setMessagesLoaded(true);
      }
    }
    
    if (!messagesLoaded) {
      loadMessages();
    }
  }, [userId, userName, messagesLoaded]);

  useEffect(() => {
    // Check URL parameters for debug mode (only for test users)
    const urlParams = new URLSearchParams(window.location.search);
    const debugParam = urlParams.get('debug');
    console.log('Debug check:', { debugParam, isTestUser, debugMode, url: window.location.href }); 
    if (debugParam === 'true' && isTestUser) {
      setDebugMode(true);
      console.log('✅ Debug mode enabled for test user');
    } else if (debugParam === 'true' && !isTestUser) {
      console.log('❌ Debug mode requested but user is not a test user');
    }
  }, [isTestUser]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      content: inputValue,
      direction: 'inbound',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, newMessage]);
    setIsLoading(true);
    const messageContent = inputValue;
    setInputValue('');

    try {
      // Send message via REST API
      const response = await fetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          userId,
          content: messageContent,
          channel: 'web_text',
          debug: debugMode && isTestUser,
        }),
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      // Store debug information if available
      if (result.debug) {
        console.log('Debug info received:', result.debug);
        setLastDebugInfo({
          ...result.debug,
          aiResponse: result.response,
          tokensUsed: result.tokensUsed
        });
      } else if (debugMode && isTestUser) {
        console.log('Debug mode active but no debug data received. Response:', result);
      }

      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        content: result.response || 'No response received',
        direction: 'outbound',
        timestamp: new Date(),
        debug: result.debug,
        communicationSent: result.communicationSent,
      };

      setMessages(prev => [...prev, aiResponse]);
    } catch (error) {
      console.error('Failed to send message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: "I'm experiencing technical difficulties. Please try again or contact conference staff for assistance.",
        direction: 'outbound',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 h-96">
        <div className="p-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Conference Assistant</h3>
              <div className="flex items-center space-x-2 mt-1">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-sm text-gray-600">Online • REST API Active</span>
                {isTestUser && debugMode && (
                  <Badge variant="outline" className="bg-orange-100 text-orange-700">
                    Debug Mode
                  </Badge>
                )}
              </div>
            </div>
            {isTestUser && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDebugMode(!debugMode)}
                className={debugMode ? "bg-orange-100 text-orange-700" : ""}
              >
                <Bug className="h-4 w-4 mr-1" />
                {debugMode ? 'Disable Debug' : 'Enable Debug'}
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 min-h-96 max-h-96">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`mb-4 ${
              message.direction === 'inbound' ? 'text-right' : 'text-left'
            }`}
          >
            <div
              className={`inline-block max-w-full lg:max-w-2xl px-4 py-3 rounded-lg shadow-sm ${
                message.direction === 'inbound'
                  ? 'bg-blue-600 text-white'
                  : message.metadata?.isAdminResponse
                  ? 'bg-green-50 text-green-900 border border-green-200 border-l-4 border-l-green-500'
                  : message.metadata?.isEscalationMessage  
                  ? 'bg-amber-50 text-amber-900 border border-amber-200 border-l-4 border-l-amber-500'
                  : 'bg-white text-gray-900 border border-gray-200'
              }`}
            >
              {/* Channel indicator for voice messages */}
              {message.channel === 'web_voice' && (
                <div className={`flex items-center gap-1 text-xs mb-2 ${
                  message.direction === 'inbound' ? 'text-blue-200' : 'text-gray-500'
                }`}>
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M9 2a1 1 0 000 2v5a1 1 0 102 0V4a1 1 0 000-2H9zM6 6a1 1 0 011-1h1a1 1 0 110 2H7a1 1 0 01-1-1zM6 10a1 1 0 011-1h1a1 1 0 110 2H7a1 1 0 01-1-1zM6 14a1 1 0 011-1h1a1 1 0 110 2H7a1 1 0 01-1-1z" clipRule="evenodd" />
                  </svg>
                  {message.direction === 'inbound' ? 'Voice message' : 'Voice response'}
                </div>
              )}
              
              {/* Admin response indicator */}
              {message.metadata?.isAdminResponse && (
                <div className="flex items-center gap-1 text-xs text-green-600 font-medium mb-2">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-6-3a2 2 0 11-4 0 2 2 0 014 0zm-2 4a5 5 0 00-4.546 2.916A5.986 5.986 0 0010 16a5.986 5.986 0 004.546-2.084A5 5 0 0010 11z" clipRule="evenodd" />
                  </svg>
                  Admin Response
                </div>
              )}
              
              {/* Escalation message indicator */}
              {message.metadata?.isEscalationMessage && (
                <div className="flex items-center gap-1 text-xs text-amber-600 font-medium mb-2">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  Escalated to Admin
                </div>
              )}
              <div className="text-sm whitespace-pre-wrap">
                {message.content.split('\n').map((line, index) => {
                  // Check if line contains time format (HH:MM - HH:MM)
                  const timePattern = /(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})/;
                  const timeMatch = line.match(timePattern);
                  
                  // Check if line starts with ** (bold markers)
                  const boldPattern = /^\*\*(.*?)\*\*/;
                  const boldMatch = line.match(boldPattern);
                  
                  if (timeMatch || boldMatch) {
                    return (
                      <div key={index} className="font-semibold mb-1">
                        {line.replace(/\*\*/g, '')}
                      </div>
                    );
                  } else if (line.trim().startsWith('-')) {
                    return (
                      <div key={index} className="ml-2 mb-1">
                        • {line.substring(1).trim()}
                      </div>
                    );
                  } else if (line.trim()) {
                    return (
                      <div key={index} className="mb-1">
                        {line}
                      </div>
                    );
                  }
                  return <br key={index} />;
                })}
              </div>
            </div>
            <div className="text-xs text-gray-500 mt-1 flex items-center justify-between">
              <span>{message.timestamp.toLocaleTimeString()}</span>
              {message.metadata?.isAdminResponse && (
                <span className="text-green-600 font-medium text-xs">Admin Response</span>
              )}
              {message.metadata?.isEscalationMessage && (
                <span className="text-amber-600 font-medium text-xs">Escalated to Admin</span>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="text-left mb-4">
            <div className="inline-block max-w-xs lg:max-w-md px-4 py-2 rounded-lg bg-gray-100">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

        <div className="p-4 border-t border-gray-200">
          <div className="flex space-x-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message... (try: 'email me this agenda')"
              disabled={isLoading}
              className="flex-1"
            />
            <Button onClick={handleSendMessage} size="sm" disabled={isLoading}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Debug Panel (only for test users) */}
      {isTestUser && debugMode && (
        <div className="mt-4 border-t border-gray-200 dark:border-gray-700 bg-orange-50 dark:bg-orange-900/20">
          <div className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <span className="text-sm font-medium text-orange-700 dark:text-orange-300">Debug Mode Active</span>
            </div>
            <SimpleDebugPanel 
              debugInfo={lastDebugInfo}
              isVisible={debugMode}
            />
          </div>
        </div>
      )}
    </div>
  );
}