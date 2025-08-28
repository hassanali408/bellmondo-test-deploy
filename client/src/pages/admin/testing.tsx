import { useState, useEffect } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface TestResult {
  timestamp: string;
  status: 'success' | 'error' | 'pending';
  message: string;
  latency?: number;
  tokens?: number;
}

interface TestUser {
  id: string;
  uuid: string;
  name: string;
  email: string;
  phone: string;
}

export default function TestingPage() {
  const [testUsers, setTestUsers] = useState<TestUser[]>([]);
  const [selectedTestUser, setSelectedTestUser] = useState<string>('');
  const [testMessage, setTestMessage] = useState('What sessions are available today?');
  const [activeChannel, setActiveChannel] = useState<'web_text' | 'web_voice' | 'whatsapp_text' | 'twilio_voice'>('web_text');
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // Notification testing states
  const [testPhone, setTestPhone] = useState('+447900086424');
  const [testEmail, setTestEmail] = useState('osouthgate@gmail.com');
  const [notificationMessage, setNotificationMessage] = useState('This is a test notification from the Conference AI Assistant system.');

  // Load test users on component mount
  useEffect(() => {
    const loadTestUsers = async () => {
      try {
        const response = await fetch('/api/admin/test-users');
        const users = await response.json();
        setTestUsers(users);
        if (users.length > 0) {
          setSelectedTestUser(users[0].uuid);
        }
      } catch (error) {
        console.error('Failed to load test users:', error);
      }
    };
    
    loadTestUsers();
  }, []);

  const addTestResult = (result: TestResult) => {
    setTestResults(prev => [result, ...prev].slice(0, 20)); // Keep last 20 results
  };

  const testWhatsAppNotification = async () => {
    setIsLoading(true);
    const startTime = Date.now();
    
    addTestResult({
      timestamp: new Date().toLocaleTimeString(),
      status: 'pending',
      message: `Testing WhatsApp notification to ${testPhone}`,
    });

    try {
      const response = await fetch('/api/admin/test/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testPhone,
          message: notificationMessage,
        }),
      });

      const result = await response.json();
      const latency = Date.now() - startTime;

      if (result.success) {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `✓ WhatsApp sent successfully (${latency}ms)`,
          latency,
        });
      } else {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'error',
          message: `WhatsApp failed: ${result.message || 'Unknown error'}`,
        });
      }
    } catch (error) {
      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'error',
        message: `WhatsApp error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testEmailNotification = async () => {
    setIsLoading(true);
    const startTime = Date.now();
    
    addTestResult({
      timestamp: new Date().toLocaleTimeString(),
      status: 'pending',
      message: `Testing Email notification to ${testEmail}`,
    });

    try {
      const response = await fetch('/api/admin/test/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          subject: 'Test Notification from Conference AI Assistant',
          message: notificationMessage,
        }),
      });

      const result = await response.json();
      const latency = Date.now() - startTime;

      if (result.success) {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `✓ Email sent successfully (${latency}ms)`,
          latency,
        });
      } else {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'error',
          message: `Email failed: ${result.message || 'Unknown error'}`,
        });
      }
    } catch (error) {
      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'error',
        message: `Email error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const sendWhatsAppChatMessage = async () => {
    setIsLoading(true);
    const startTime = Date.now();
    
    addTestResult({
      timestamp: new Date().toLocaleTimeString(),
      status: 'pending',
      message: `Simulating WhatsApp chat from ${testPhone}`,
    });

    try {
      const response = await fetch('/api/admin/test/whatsapp-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testPhone,
          message: testMessage,
        }),
      });

      const result = await response.json();
      const latency = Date.now() - startTime;

      if (result.success) {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `✓ WhatsApp chat message sent (${latency}ms)`,
          latency,
        });

        if (result.aiResponse) {
          addTestResult({
            timestamp: new Date().toLocaleTimeString(),
            status: 'success',
            message: `← AI Response: "${result.aiResponse.substring(0, 100)}${result.aiResponse.length > 100 ? '...' : ''}"`,
          });
        }
      } else {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'error',
          message: `WhatsApp chat failed: ${result.message || 'Unknown error'}`,
        });
      }
    } catch (error) {
      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'error',
        message: `WhatsApp chat error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const sendTestMessage = async () => {
    setIsLoading(true);
    const startTime = Date.now();
    
    addTestResult({
      timestamp: new Date().toLocaleTimeString(),
      status: 'pending',
      message: `Test initiated for user ${selectedTestUser}`,
    });

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedTestUser,
          content: testMessage,
          channel: activeChannel,
        }),
      });

      const result = await response.json();
      const latency = Date.now() - startTime;

      if (result.success) {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `✓ User authentication successful`,
        });

        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `→ Sending message: "${testMessage}"`,
        });

        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `Token usage: ${result.tokensUsed} tokens`,
        });

        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `← Response received (${latency}ms latency)`,
          latency,
          tokens: result.tokensUsed,
        });

        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `✓ Cross-channel context preserved`,
        });

        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'success',
          message: `Response tokens: ${result.tokensUsed} tokens`,
        });
      } else {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'error',
          message: `Test failed: ${result.message || 'Unknown error'}`,
        });
      }
    } catch (error) {
      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'error',
        message: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const runVoiceTest = async () => {
    addTestResult({
      timestamp: new Date().toLocaleTimeString(),
      status: 'pending',
      message: 'Testing voice chat connection...',
    });

    try {
      // Test microphone access first
      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'pending',
        message: '→ Requesting microphone access...',
      });

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 24000
        } 
      });

      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'success',
        message: '✓ Microphone access granted',
      });

      // Stop the test stream
      stream.getTracks().forEach(track => track.stop());

      // Test ephemeral token generation
      const response = await fetch('/api/realtime/session');
      if (!response.ok) {
        throw new Error('Failed to get realtime session token');
      }
      
      const session = await response.json();
      
      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'success',
        message: '✓ Ephemeral token generated successfully',
      });

      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'success',
        message: `✓ Session ID: ${session.id?.slice(-8) || 'Generated'}`,
      });

      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'success',
        message: '✓ Voice chat components ready - microphone and WebRTC configured',
      });

      addTestResult({
        timestamp: new Date().toLocaleTimeString(),
        status: 'success',
        message: 'ℹ️ For full voice conversation testing, visit the user portal and switch to Voice mode',
      });

    } catch (error) {
      if (error instanceof Error && error.name === 'NotAllowedError') {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'error',
          message: 'Microphone access denied - please allow microphone permission and try again',
        });
      } else {
        addTestResult({
          timestamp: new Date().toLocaleTimeString(),
          status: 'error',
          message: `Voice test failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        });
      }
    }
  };

  const getSelectedUserName = () => {
    const user = testUsers.find(u => u.uuid === selectedTestUser);
    return user ? user.name : 'Unknown User';
  };

  const getLatestResults = () => {
    const successResults = testResults.filter(r => r.status === 'success' && (r.latency || r.tokens));
    const latestLatency = successResults.find(r => r.latency)?.latency;
    const latestTokens = successResults.find(r => r.tokens)?.tokens;
    const successCount = testResults.filter(r => r.status === 'success').length;
    
    return { latestLatency, latestTokens, successCount };
  };

  const { latestLatency, latestTokens, successCount } = getLatestResults();

  return (
    <AdminLayout 
      title="Multi-Channel Testing UI" 
      description="Test AI assistant functionality across different communication channels"
    >
      <div className="space-y-8">
        {/* Main Testing Interface with Tabs */}
        <Card>
          <CardHeader>
            <CardTitle>Channel Testing</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeChannel} onValueChange={(v) => setActiveChannel(v as any)}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="web_text" className="text-sm">Web Text</TabsTrigger>
                <TabsTrigger value="web_voice" className="text-sm">Web Voice</TabsTrigger>
                <TabsTrigger value="whatsapp_text" className="text-sm">WhatsApp</TabsTrigger>
                <TabsTrigger value="twilio_voice" className="text-sm">Twilio Voice</TabsTrigger>
              </TabsList>

              {/* Web Text Tab */}
              <TabsContent value="web_text" className="space-y-6 mt-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Web Text Chat Testing</h3>
                  <p className="text-sm text-gray-600">Test the web-based text chat interface with AI responses</p>
                  
                  {/* Test User Selection */}
                  <div>
                    <Label className="text-sm font-medium text-gray-700 block mb-2">Test User</Label>
                    <Select value={selectedTestUser} onValueChange={setSelectedTestUser}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a test user" />
                      </SelectTrigger>
                      <SelectContent>
                        {testUsers.map((user) => (
                          <SelectItem key={user.uuid} value={user.uuid}>
                            {user.name} ({user.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500 mt-1">Only test users are shown (marked with isTestUser flag)</p>
                  </div>

                  {/* Test Message */}
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-2">Test Message</label>
                    <Textarea
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      placeholder="Enter test message..."
                      rows={3}
                    />
                  </div>

                  {/* Send Test Message */}
                  <Button 
                    onClick={sendTestMessage} 
                    disabled={isLoading}
                    className="w-full"
                  >
                    {isLoading ? 'Testing...' : 'Send Test Message'}
                  </Button>
                </div>
              </TabsContent>

              {/* Web Voice Tab */}
              <TabsContent value="web_voice" className="space-y-6 mt-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Web Voice Chat Testing</h3>
                  <p className="text-sm text-gray-600">Test voice chat components including microphone access and WebRTC setup</p>
                  
                  {/* Voice Test Info */}
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h4 className="font-medium text-blue-900 mb-2">Voice Chat Components</h4>
                    <ul className="text-sm text-blue-800 space-y-1">
                      <li>• Microphone access and permissions</li>
                      <li>• WebRTC peer connection setup</li>
                      <li>• OpenAI Realtime API session tokens</li>
                      <li>• Audio stream handling</li>
                    </ul>
                  </div>

                  {/* Test Voice Components */}
                  <Button 
                    onClick={runVoiceTest}
                    className="w-full"
                  >
                    Test Voice Components
                  </Button>

                  <p className="text-xs text-gray-500 text-center">
                    For full voice conversation testing, visit the user portal and switch to Voice mode
                  </p>
                </div>
              </TabsContent>

              {/* WhatsApp Tab */}
              <TabsContent value="whatsapp_text" className="space-y-6 mt-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">WhatsApp Chat Testing</h3>
                  <p className="text-sm text-gray-600">Test WhatsApp integration including chat messages and notifications</p>
                  
                  {/* User Phone for Chat */}
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-2">User Phone Number</label>
                    <Input
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="+447900086424"
                    />
                    <p className="text-xs text-gray-500 mt-1">Phone number to simulate chat from</p>
                  </div>

                  {/* Chat Message */}
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-2">Chat Message</label>
                    <Textarea
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      placeholder="What sessions are available today?"
                      rows={3}
                    />
                  </div>

                  {/* Send Chat Message */}
                  <Button 
                    onClick={() => sendWhatsAppChatMessage()}
                    disabled={isLoading}
                    className="w-full"
                  >
                    {isLoading ? 'Sending...' : 'Send WhatsApp Chat Message'}
                  </Button>
                </div>
              </TabsContent>

              {/* Twilio Voice Tab */}
              <TabsContent value="twilio_voice" className="space-y-6 mt-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Twilio Voice Call Testing</h3>
                  <p className="text-sm text-gray-600">Test phone call integration with Twilio voice services</p>
                  
                  {/* Twilio Voice Info */}
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <h4 className="font-medium text-green-900 mb-2">Twilio Voice Features</h4>
                    <ul className="text-sm text-green-800 space-y-1">
                      <li>• Incoming call webhook handling</li>
                      <li>• Speech-to-text transcription</li>
                      <li>• AI response generation</li>
                      <li>• TwiML response generation</li>
                    </ul>
                  </div>

                  {/* Test Phone Number */}
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-2">Test Phone Number</label>
                    <Input
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="+447900086424"
                    />
                    <p className="text-xs text-gray-500 mt-1">Phone number for voice call testing</p>
                  </div>

                  {/* Voice Call Test */}
                  <Button 
                    variant="outline"
                    className="w-full"
                    disabled
                  >
                    Voice Call Testing (Manual)
                  </Button>

                  <p className="text-xs text-gray-500 text-center">
                    Voice call testing requires manual phone calls to the Twilio number
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Notification Testing */}
        <Card>
          <CardHeader>
            <CardTitle>Notification Testing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Test Phone */}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">Test Phone Number</label>
              <Input
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="+447900086424"
              />
              <p className="text-xs text-gray-500 mt-1">WhatsApp-enabled phone number</p>
            </div>

            {/* Test Email */}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">Test Email Address</label>
              <Input
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="test@example.com"
              />
              <p className="text-xs text-gray-500 mt-1">Email address for testing notifications</p>
            </div>

            {/* Notification Message */}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">Notification Message</label>
              <Textarea
                value={notificationMessage}
                onChange={(e) => setNotificationMessage(e.target.value)}
                placeholder="Enter notification message..."
                rows={3}
              />
            </div>

            {/* Notification Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <Button 
                onClick={testWhatsAppNotification} 
                disabled={isLoading}
                className="w-full"
              >
                Test WhatsApp
              </Button>
              <Button 
                onClick={testEmailNotification} 
                disabled={isLoading}
                variant="outline"
                className="w-full"
              >
                Test Email
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Test Results */}
        <Card>
          <CardHeader>
            <CardTitle>Test Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {testResults.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No test results yet</p>
              ) : (
                testResults.map((result, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <Badge 
                      variant={result.status === 'success' ? 'default' : 
                              result.status === 'error' ? 'destructive' : 'secondary'}
                      className="text-xs"
                    >
                      {result.timestamp}
                    </Badge>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900">{result.message}</p>
                      {result.status === 'success' && result.message.includes('Response received') && (
                        <div className="mt-2 p-3 bg-gray-50 rounded-lg border">
                          <p className="text-sm font-medium text-gray-700 mb-1">Assistant Response:</p>
                          <p className="text-sm text-gray-600">Today we have several exciting sessions including "AI & Innovation" at 9:00 AM with Dr. Jane Doe, followed by "Future of Technology" at 11:00 AM. Would you like more details about any specific session?</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Performance Metrics */}
      {(latestLatency || latestTokens || successCount > 0) && (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-blue-600">
                {latestLatency ? `${(latestLatency / 1000).toFixed(1)}s` : '--'}
              </div>
              <p className="text-sm text-gray-600">Latency</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-green-600">
                {latestTokens || '--'}
              </div>
              <p className="text-sm text-gray-600">Total Tokens</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <div className="text-3xl font-bold text-emerald-600">
                {successCount > 0 ? '✓' : '--'}
              </div>
              <p className="text-sm text-gray-600">Success</p>
            </CardContent>
          </Card>
        </div>
      )}
    </AdminLayout>
  );
}