import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, XCircle, Phone, MessageSquare, Bot } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface SystemConfig {
  twilio: {
    configured: boolean;
    phoneNumber?: string;
    whatsappNumber?: string;
  };
  openai: {
    configured: boolean;
  };
}

interface TestResult {
  success: boolean;
  message?: string;
  error?: string;
  response?: string;
  usage?: any;
}

export default function SystemTest() {
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [whatsappMessage, setWhatsappMessage] = useState('Hello! This is a test message from the conference assistant.');
  const [openaiMessage, setOpenaiMessage] = useState('What sessions are available today at the conference?');
  const [conversationType, setConversationType] = useState('web_text');

  const queryClient = useQueryClient();

  // Get system configuration
  const { data: config, isLoading: configLoading } = useQuery<SystemConfig>({
    queryKey: ['/api/test/test-config'],
    queryFn: async () => {
      const response = await fetch('/api/test/test-config');
      if (!response.ok) {
        throw new Error('Failed to fetch config');
      }
      return response.json();
    }
  });

  // WhatsApp test mutation
  const whatsappTest = useMutation({
    mutationFn: async ({ phone, message }: { phone: string; message: string }): Promise<TestResult> => {
      const response = await fetch('/api/test/test-whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone, message })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    }
  });

  // OpenAI test mutation
  const openaiTest = useMutation({
    mutationFn: async ({ message, conversationType }: { message: string; conversationType: string }): Promise<TestResult> => {
      const response = await fetch('/api/test/test-openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message, conversationType })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    }
  });

  const handleWhatsAppTest = () => {
    if (!whatsappPhone.trim()) {
      alert('Please enter a phone number');
      return;
    }
    whatsappTest.mutate({ phone: whatsappPhone, message: whatsappMessage });
  };

  const handleOpenAITest = () => {
    if (!openaiMessage.trim()) {
      alert('Please enter a test message');
      return;
    }
    openaiTest.mutate({ message: openaiMessage, conversationType });
  };

  if (configLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">Loading system configuration...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">System Integration Tests</h1>
        <Badge variant="secondary">Development Mode</Badge>
      </div>

      {/* System Configuration Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="h-5 w-5" />
              Twilio Integration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span>Configuration Status</span>
              {config?.twilio.configured ? (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Configured
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <XCircle className="h-3 w-3 mr-1" />
                  Not Configured
                </Badge>
              )}
            </div>
            {config?.twilio.phoneNumber && (
              <div className="text-sm text-muted-foreground">
                Phone: {config.twilio.phoneNumber}
              </div>
            )}
            {config?.twilio.whatsappNumber && (
              <div className="text-sm text-muted-foreground">
                WhatsApp: {config.twilio.whatsappNumber}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              OpenAI Integration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span>Configuration Status</span>
              {config?.openai.configured ? (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Configured
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <XCircle className="h-3 w-3 mr-1" />
                  Not Configured
                </Badge>
              )}
            </div>
            <div className="text-sm text-muted-foreground">
              Model: GPT-4o (latest)
            </div>
          </CardContent>
        </Card>
      </div>

      {/* WhatsApp Test */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            WhatsApp Message Test
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="whatsapp-phone">Phone Number (with country code)</Label>
              <Input
                id="whatsapp-phone"
                placeholder="+1234567890"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp-message">Test Message</Label>
              <Textarea
                id="whatsapp-message"
                value={whatsappMessage}
                onChange={(e) => setWhatsappMessage(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </div>
          
          <Button 
            onClick={handleWhatsAppTest}
            disabled={!config?.twilio.configured || whatsappTest.isPending}
            className="w-full md:w-auto"
          >
            {whatsappTest.isPending ? 'Sending...' : 'Send Test WhatsApp Message'}
          </Button>

          {whatsappTest.data && (
            <Alert className={whatsappTest.data.success ? 'border-green-200' : 'border-red-200'}>
              <AlertDescription>
                {whatsappTest.data.success ? 
                  `✅ ${whatsappTest.data.message}` : 
                  `❌ ${whatsappTest.data.error}`
                }
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* OpenAI Test */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            OpenAI Response Test
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="openai-message">Test Message</Label>
              <Textarea
                id="openai-message"
                value={openaiMessage}
                onChange={(e) => setOpenaiMessage(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="conversation-type">Channel Type</Label>
              <select
                id="conversation-type"
                value={conversationType}
                onChange={(e) => setConversationType(e.target.value)}
                className="w-full p-2 border rounded-md"
              >
                <option value="web_text">Web Text</option>
                <option value="web_voice">Web Voice</option>
                <option value="whatsapp_text">WhatsApp Text</option>
                <option value="whatsapp_voice">WhatsApp Voice</option>
                <option value="twilio_voice">Twilio Voice</option>
              </select>
            </div>
          </div>
          
          <Button 
            onClick={handleOpenAITest}
            disabled={!config?.openai.configured || openaiTest.isPending}
            className="w-full md:w-auto"
          >
            {openaiTest.isPending ? 'Processing...' : 'Test OpenAI Response'}
          </Button>

          {openaiTest.data && (
            <div className="space-y-3">
              <Alert className={openaiTest.data.success ? 'border-green-200' : 'border-red-200'}>
                <AlertDescription>
                  {openaiTest.data.success ? 
                    '✅ OpenAI response generated successfully' : 
                    `❌ ${openaiTest.data.error}`
                  }
                </AlertDescription>
              </Alert>
              
              {openaiTest.data.success && openaiTest.data.response && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">AI Response</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm whitespace-pre-wrap">{openaiTest.data.response}</p>
                    {openaiTest.data.usage && (
                      <div className="mt-3 text-xs text-muted-foreground">
                        Tokens used: {openaiTest.data.usage.totalTokens} 
                        (prompt: {openaiTest.data.usage.promptTokens}, 
                        completion: {openaiTest.data.usage.completionTokens})
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Alert>
        <AlertDescription>
          <strong>Note:</strong> These tests use development endpoints. WhatsApp messages will be sent to real phone numbers if Twilio is properly configured.
          Make sure you have permission to send messages to the test phone number.
        </AlertDescription>
      </Alert>
    </div>
  );
}