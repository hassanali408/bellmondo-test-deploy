import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const channels = ['Web Chat', 'Web Voice', 'WhatsApp', 'Twilio'];

interface TestResult {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

export default function TestingUI() {
  const [activeChannel, setActiveChannel] = useState('Web Chat');
  const [testUuid, setTestUuid] = useState('');
  const [testMessage, setTestMessage] = useState('What sessions are available today?');
  const [testResults, setTestResults] = useState<TestResult[]>([
    { timestamp: '10:24:32', message: 'Test initiated for user_test_123', type: 'info' },
    { timestamp: '10:24:32', message: '✓ User authentication successful', type: 'success' },
    { timestamp: '10:24:33', message: '→ Sending message: "What sessions are available today?"', type: 'info' },
    { timestamp: '10:24:33', message: 'Token usage: 45 tokens', type: 'info' },
    { timestamp: '10:24:34', message: '← Response received (1.2s latency)', type: 'success' },
    { timestamp: '10:24:34', message: '✓ Cross-channel context preserved', type: 'info' },
    { timestamp: '10:24:34', message: 'Response tokens: 67 tokens', type: 'info' },
  ]);
  const [metrics, setMetrics] = useState({
    latency: '1.2s',
    tokens: 112,
    success: '✓',
  });

  const handleSendTest = () => {
    const newResults: TestResult[] = [
      { timestamp: new Date().toLocaleTimeString(), message: `Test initiated for ${testUuid || 'test_user'}`, type: 'info' },
      { timestamp: new Date().toLocaleTimeString(), message: '✓ User authentication successful', type: 'success' },
      { timestamp: new Date().toLocaleTimeString(), message: `→ Sending message: "${testMessage}"`, type: 'info' },
    ];
    
    setTestResults(prev => [...newResults, ...prev]);
    
    // Simulate response after delay
    setTimeout(() => {
      setTestResults(prev => [
        { timestamp: new Date().toLocaleTimeString(), message: '← Response received (0.8s latency)', type: 'success' },
        ...prev
      ]);
      setMetrics({
        latency: '0.8s',
        tokens: Math.floor(Math.random() * 200) + 50,
        success: '✓',
      });
    }, 800);
  };

  const getMessageColor = (type: string) => {
    switch (type) {
      case 'success': return 'text-green-600';
      case 'error': return 'text-red-600';
      default: return 'text-gray-500';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Channel Test Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Channel Testing</CardTitle>
          <div className="flex space-x-2">
            {channels.map(channel => (
              <Button
                key={channel}
                variant={channel === activeChannel ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveChannel(channel)}
              >
                {channel}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Test User UUID</label>
            <Input
              value={testUuid}
              onChange={(e) => setTestUuid(e.target.value)}
              placeholder="Enter user UUID or generate new"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Test Message</label>
            <Textarea
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              rows={3}
              placeholder="Enter test message"
            />
          </div>
          <div className="flex space-x-3">
            <Button onClick={handleSendTest} className="flex-1">
              <i className="fas fa-paper-plane mr-2"></i>
              Send Test Message
            </Button>
            <Button variant="outline">
              <i className="fas fa-microphone mr-2"></i>
              Voice Test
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
          <div className="bg-gray-50 rounded-lg p-4 h-80 overflow-y-auto mb-4">
            <div className="space-y-2">
              {testResults.map((result, index) => (
                <div key={index} className={`text-xs ${getMessageColor(result.type)}`}>
                  [{result.timestamp}] {result.message}
                </div>
              ))}
              {testResults.length > 5 && (
                <div className="bg-white p-3 rounded border text-sm">
                  <strong>Assistant:</strong> Today we have several exciting sessions including "AI & Innovation" at 9:00 AM with Dr. Jane Doe, followed by "Future of Technology" at 11:00 AM. Would you like more details about any specific session?
                </div>
              )}
            </div>
          </div>

          {/* Test Metrics */}
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="text-lg font-semibold text-green-600">{metrics.latency}</div>
              <div className="text-xs text-green-600">Latency</div>
            </div>
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <div className="text-lg font-semibold text-blue-600">{metrics.tokens}</div>
              <div className="text-xs text-blue-600">Total Tokens</div>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="text-lg font-semibold text-green-600">{metrics.success}</div>
              <div className="text-xs text-green-600">Success</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
