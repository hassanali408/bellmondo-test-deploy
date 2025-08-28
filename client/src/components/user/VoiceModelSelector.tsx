import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Mic, Settings, Volume2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface VoiceModelSelectorProps {
  userId: string;
  onModelChange?: (model: 'openai' | 'elevenlabs') => void;
}

export function VoiceModelSelector({ userId, onModelChange }: VoiceModelSelectorProps) {
  const [selectedModel, setSelectedModel] = useState<'openai' | 'elevenlabs'>('openai');
  const [loading, setLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const { toast } = useToast();

  // Load current voice model preference
  useEffect(() => {
    const loadCurrentModel = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/voice/voice-model/${userId}`);
        if (response.ok) {
          const data = await response.json();
          setSelectedModel(data.voiceModel || 'openai');
        }
      } catch (error) {
        console.error('Failed to load voice model:', error);
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      loadCurrentModel();
    }
  }, [userId]);

  const updateVoiceModel = async (model: 'openai' | 'elevenlabs') => {
    try {
      setIsUpdating(true);
      
      const response = await fetch('/api/voice/voice-model', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          voiceModel: model
        })
      });

      if (response.ok) {
        const data = await response.json();
        setSelectedModel(model);
        onModelChange?.(model);
        
        toast({
          title: "Voice Model Updated",
          description: `Switched to ${model === 'openai' ? 'OpenAI Realtime' : 'ElevenLabs'} for voice chat`,
        });
      } else {
        throw new Error('Failed to update voice model');
      }
    } catch (error) {
      console.error('Voice model update error:', error);
      toast({
        title: "Update Failed",
        description: "Could not update voice model preference. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Voice Settings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded mb-2"></div>
            <div className="h-4 bg-gray-200 rounded mb-4"></div>
            <div className="h-10 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="voice-model-selector">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Voice Model Selection
        </CardTitle>
        <CardDescription>
          Choose your preferred voice AI engine for voice chat conversations
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <RadioGroup
          value={selectedModel}
          onValueChange={(value) => updateVoiceModel(value as 'openai' | 'elevenlabs')}
          className="space-y-4"
          disabled={isUpdating}
        >
          {/* OpenAI Realtime */}
          <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            <RadioGroupItem value="openai" id="openai" className="mt-1" />
            <div className="flex-1">
              <Label htmlFor="openai" className="text-base font-medium cursor-pointer">
                <div className="flex items-center gap-2">
                  <Mic className="h-4 w-4" />
                  OpenAI Realtime API
                  <Badge variant="secondary">Current</Badge>
                </div>
              </Label>
              <p className="text-sm text-muted-foreground mt-1">
                Ultra-low latency voice chat with natural conversation flow. 
                Features advanced barge-in capabilities and seamless integration 
                with AI assistant tools.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="outline" className="text-xs">
                  WebRTC
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Server VAD
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Tool Calling
                </Badge>
              </div>
            </div>
          </div>

          {/* ElevenLabs */}
          <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            <RadioGroupItem value="elevenlabs" id="elevenlabs" className="mt-1" />
            <div className="flex-1">
              <Label htmlFor="elevenlabs" className="text-base font-medium cursor-pointer">
                <div className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4" />
                  ElevenLabs Conversational AI
                  <Badge variant="secondary">Premium Audio</Badge>
                </div>
              </Label>
              <p className="text-sm text-muted-foreground mt-1">
                Professional-grade voice synthesis with natural conversation flow. 
                Enhanced audio quality with customizable voice characteristics 
                and emotional expression.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="outline" className="text-xs">
                  Premium Voice
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Custom Prompts
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Agent Framework
                </Badge>
              </div>
            </div>
          </div>
        </RadioGroup>

        {isUpdating && (
          <div className="flex items-center justify-center p-4 text-sm text-muted-foreground">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mr-2"></div>
            Updating voice model...
          </div>
        )}

        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground">
            Voice model changes will apply to new voice chat sessions. 
            Current conversations will continue with their original model.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}