import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, Code, Copy, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface DebugInfo {
  systemPrompt?: string;
  messages?: any[];
  context?: any;
  toolCalls?: any[];
  error?: string;
  aiResponse?: string;
  tokensUsed?: number;
}

interface SimpleDebugPanelProps {
  debugInfo?: DebugInfo;
  isVisible: boolean;
}

export default function SimpleDebugPanel({ debugInfo, isVisible }: SimpleDebugPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isVisible || !debugInfo) {
    return null;
  }

  const copyAllDebugData = async () => {
    const debugData = {
      systemPrompt: debugInfo.systemPrompt,
      userPrompts: debugInfo.messages?.filter(m => m.role === 'user').map(m => m.content),
      context: debugInfo.context,
      aiResponse: debugInfo.aiResponse,
      toolCalls: debugInfo.toolCalls,
      tokensUsed: debugInfo.tokensUsed,
      error: debugInfo.error
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(debugData, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy debug data:', err);
    }
  };

  return (
    <Card className="border-orange-200 bg-white shadow-xl">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-orange-800 text-sm">
          <div className="flex items-center gap-2">
            <Code className="h-4 w-4" />
            Debug
            <Badge variant="outline" className="bg-orange-100 text-orange-700 text-xs">
              Test Mode
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={copyAllDebugData}
            className="h-6 w-6 p-0"
            title="Copy all debug data"
          >
            {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-2">
        <Button 
          variant="ghost" 
          size="sm"
          className="w-full justify-between mb-2 text-xs"
          onClick={() => setExpanded(!expanded)}
        >
          <span>Details</span>
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </Button>
        
        {expanded && (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {debugInfo.systemPrompt && (
              <div>
                <h4 className="font-semibold mb-1 text-xs">System Prompt:</h4>
                <div className="bg-gray-100 p-2 rounded-md max-h-24 overflow-y-auto">
                  <pre className="text-xs whitespace-pre-wrap font-mono">
                    {debugInfo.systemPrompt}
                  </pre>
                </div>
              </div>
            )}
            
            {debugInfo.aiResponse && (
              <div>
                <h4 className="font-semibold mb-1 text-xs">AI Response:</h4>
                <div className="bg-blue-50 p-2 rounded-md max-h-24 overflow-y-auto">
                  <pre className="text-xs whitespace-pre-wrap font-mono">
                    {debugInfo.aiResponse}
                  </pre>
                </div>
              </div>
            )}

            {debugInfo.toolCalls && debugInfo.toolCalls.length > 0 && (
              <div>
                <h4 className="font-semibold mb-1 text-xs">Tool Calls ({debugInfo.toolCalls.length}):</h4>
                <div className="bg-green-50 p-2 rounded-md max-h-24 overflow-y-auto space-y-1">
                  {debugInfo.toolCalls.map((call, index) => (
                    <div key={index} className="border-b border-green-200 pb-1">
                      <div className="text-xs font-mono">
                        <span className="font-semibold">{call.function?.name || call.type}</span>
                        {call.function?.arguments && (
                          <pre className="text-xs mt-1 text-green-700">
                            {JSON.stringify(call.function.arguments, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {debugInfo.context && (
              <div>
                <h4 className="font-semibold mb-1 text-xs">Context:</h4>
                <div className="bg-gray-100 p-2 rounded-md max-h-24 overflow-y-auto">
                  <pre className="text-xs whitespace-pre-wrap font-mono">
                    {JSON.stringify(debugInfo.context, null, 2)}
                  </pre>
                </div>
              </div>
            )}
            
            {debugInfo.messages && (
              <div>
                <h4 className="font-semibold mb-1 text-xs">Messages ({debugInfo.messages.length}):</h4>
                <div className="bg-gray-100 p-2 rounded-md max-h-24 overflow-y-auto space-y-1">
                  {debugInfo.messages.map((msg, index) => (
                    <div key={index} className="border-b border-gray-300 pb-2">
                      <Badge variant={msg.role === 'system' ? 'destructive' : msg.role === 'user' ? 'default' : 'secondary'}>
                        {msg.role}
                      </Badge>
                      <pre className="text-xs mt-1 whitespace-pre-wrap font-mono">
                        {typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {debugInfo.tokensUsed && (
              <div>
                <h4 className="font-semibold mb-1 text-xs">Tokens Used:</h4>
                <div className="bg-purple-50 p-2 rounded-md">
                  <span className="text-xs font-mono text-purple-700">{debugInfo.tokensUsed}</span>
                </div>
              </div>
            )}

            {debugInfo.error && (
              <div>
                <h4 className="font-semibold mb-1 text-xs text-red-600">Error:</h4>
                <div className="bg-red-100 p-2 rounded-md max-h-24 overflow-y-auto">
                  <pre className="text-xs whitespace-pre-wrap font-mono text-red-800">
                    {debugInfo.error}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}