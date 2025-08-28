import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, Code, Database, MessageSquare, Settings } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface DebugInfo {
  systemPrompt?: string;
  messages?: any[];
  context?: any;
  error?: string;
}

interface DebugPanelProps {
  debugInfo?: DebugInfo;
  lastMessage?: any;
  isVisible: boolean;
}

export default function DebugPanel({ debugInfo, lastMessage, isVisible }: DebugPanelProps) {
  const [expandedSections, setExpandedSections] = useState<{ [key: string]: boolean }>({
    systemPrompt: false,
    context: false,
    messages: false,
    apiResponse: false,
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  if (!isVisible || !debugInfo) {
    return null;
  }

  return (
    <Card className="mt-4 border-orange-200 bg-orange-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-orange-800">
          <Code className="h-5 w-5" />
          Debug Information
          <Badge variant="outline" className="bg-orange-100 text-orange-700">
            Test User Mode
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* System Prompt Section */}
        <Collapsible.Root
          open={expandedSections.systemPrompt}
          onOpenChange={() => toggleSection('systemPrompt')}
        >
          <Collapsible.Trigger asChild>
            <Button variant="ghost" className="w-full justify-between p-2">
              <span className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                System Prompt
              </span>
              {expandedSections.systemPrompt ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="bg-gray-100 p-3 rounded-md">
              <pre className="text-xs whitespace-pre-wrap font-mono overflow-x-auto">
                {debugInfo.systemPrompt || 'No system prompt available'}
              </pre>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Context Section */}
        <Collapsible
          open={expandedSections.context}
          onOpenChange={() => toggleSection('context')}
        >
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-2">
              <span className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                Context Data
              </span>
              {expandedSections.context ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="bg-gray-100 p-3 rounded-md">
              <pre className="text-xs whitespace-pre-wrap font-mono overflow-x-auto">
                {JSON.stringify(debugInfo.context, null, 2)}
              </pre>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Messages Section */}
        <Collapsible
          open={expandedSections.messages}
          onOpenChange={() => toggleSection('messages')}
        >
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-2">
              <span className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                OpenAI Messages ({debugInfo.messages?.length || 0})
              </span>
              {expandedSections.messages ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-2">
              {debugInfo.messages?.map((msg, index) => (
                <div key={index} className="bg-gray-100 p-3 rounded-md">
                  <div className="font-semibold text-sm mb-1">
                    <Badge variant={msg.role === 'system' ? 'destructive' : msg.role === 'user' ? 'default' : 'secondary'}>
                      {msg.role}
                    </Badge>
                  </div>
                  <pre className="text-xs whitespace-pre-wrap font-mono">
                    {typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* API Response Section */}
        {lastMessage && (
          <Collapsible
            open={expandedSections.apiResponse}
            onOpenChange={() => toggleSection('apiResponse')}
          >
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="w-full justify-between p-2">
                <span className="flex items-center gap-2">
                  <Code className="h-4 w-4" />
                  Last API Response
                </span>
                {expandedSections.apiResponse ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="bg-gray-100 p-3 rounded-md">
                <pre className="text-xs whitespace-pre-wrap font-mono overflow-x-auto">
                  {JSON.stringify(lastMessage, null, 2)}
                </pre>
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Error Section */}
        {debugInfo.error && (
          <div className="bg-red-50 border border-red-200 p-3 rounded-md">
            <h4 className="font-semibold text-red-800 mb-2">Error:</h4>
            <pre className="text-xs text-red-700 whitespace-pre-wrap font-mono">
              {debugInfo.error}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}