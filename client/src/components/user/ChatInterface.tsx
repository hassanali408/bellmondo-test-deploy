import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageCircle, Mic } from 'lucide-react';
import SimpleChatInterface from './SimpleChatInterface';
import VoiceChat from './VoiceChat';

interface ChatInterfaceProps {
  userId: string;
  userName?: string;
  isTestUser?: boolean;
}

export default function ChatInterface({ userId, userName, isTestUser = false }: ChatInterfaceProps) {
  const [activeMode, setActiveMode] = useState<'text' | 'voice'>('text');

  return (
    <Card className="bg-white rounded-xl shadow-lg border border-gray-200">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
          <CardTitle className="text-lg sm:text-xl font-semibold text-gray-900">
            Conference Assistant
          </CardTitle>
          <div className="flex items-center space-x-2">
            <span className="text-xs sm:text-sm text-gray-500 hidden sm:inline">Mode:</span>
            <Tabs value={activeMode} onValueChange={(v) => setActiveMode(v as any)}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="text" className="flex items-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                  <MessageCircle className="h-4 w-4" />
                  <span className="text-xs sm:text-sm">Text</span>
                </TabsTrigger>
                <TabsTrigger value="voice" className="flex items-center space-x-1 sm:space-x-2 px-2 sm:px-3">
                  <Mic className="h-4 w-4" />
                  <span className="text-xs sm:text-sm">Voice</span>
                </TabsTrigger>
                </TabsList>
            </Tabs>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-0">
        <Tabs value={activeMode} onValueChange={(v) => setActiveMode(v as any)}>
          <TabsContent value="text" className="m-0 p-6">
            <SimpleChatInterface userId={userId} userName={userName} isTestUser={isTestUser} />
          </TabsContent>
          
          <TabsContent value="voice" className="m-0 p-6">
            <VoiceChat userId={userId} userName={userName} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}