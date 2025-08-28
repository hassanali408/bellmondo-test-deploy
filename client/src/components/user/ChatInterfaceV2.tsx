import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, Send, Loader2, Bug, Volume2 } from 'lucide-react';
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

interface ChatInterfaceV2Props {
  userId: string;
  userName?: string;
  isTestUser?: boolean;
}

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';
type VoiceModel = 'openai' | 'elevenlabs';

export default function ChatInterfaceV2({ userId, userName, isTestUser = false }: ChatInterfaceV2Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [lastDebugInfo, setLastDebugInfo] = useState<any>(null);
  
  // Voice chat states
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState<string>('');
  const [aiTranscript, setAiTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [voiceModel, setVoiceModel] = useState<VoiceModel>('openai');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  
  // Voice chat refs
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  
  // ElevenLabs refs
  const elevenLabsWidgetRef = useRef<any>(null);
  const conversationRef = useRef<any>(null);
  
  // Fixed: Use refs for transcript accumulation to avoid stale closures
  const aiTranscriptRef = useRef<string>('');
  const userTranscriptRef = useRef<string>('');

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

  // Load user's voice model preference
  useEffect(() => {
    async function loadVoiceModelPreference() {
      try {
        const response = await fetch(`/api/voice/voice-model/${userId}`);
        if (response.ok) {
          const data = await response.json();
          setVoiceModel(data.voiceModel || 'openai');
        }
      } catch (error) {
        console.error('Failed to load voice model preference:', error);
        setVoiceModel('openai'); // Default to OpenAI
      }
    }

    if (userId) {
      loadVoiceModelPreference();
    }
  }, [userId]);

  useEffect(() => {
    // Check URL parameters for debug mode (only for test users)
    const urlParams = new URLSearchParams(window.location.search);
    const debugParam = urlParams.get('debug');
    if (debugParam === 'true' && isTestUser) {
      setDebugMode(true);
    }
  }, [isTestUser]);

  // Scroll to bottom when messages are loaded or component mounts
  useEffect(() => {
    if (messagesLoaded && messages.length > 0) {
      // Small delay to ensure DOM is fully rendered
      setTimeout(scrollToBottom, 100);
    }
  }, [messagesLoaded, messages.length]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      content: inputValue,
      direction: 'inbound',
      timestamp: new Date(),
      channel: 'web_text',
    };

    setMessages(prev => [...prev, newMessage]);
    setTimeout(scrollToBottom, 100);
    setIsLoading(true);
    const messageContent = inputValue;
    setInputValue('');

    try {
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

      if (result.debug) {
        console.log('Debug info received:', result.debug);
        setLastDebugInfo({
          ...result.debug,
          aiResponse: result.response,
          tokensUsed: result.tokensUsed
        });
      }

      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        content: result.response || 'No response received',
        direction: 'outbound',
        timestamp: new Date(),
        debug: result.debug,
        communicationSent: result.communicationSent,
        channel: 'web_text',
      };

      setMessages(prev => [...prev, aiResponse]);
      setTimeout(scrollToBottom, 100);
    } catch (error) {
      console.error('Failed to send message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: "I'm experiencing technical difficulties. Please try again or contact conference staff for assistance.",
        direction: 'outbound',
        timestamp: new Date(),
        channel: 'web_text',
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

  // Helper functions for transcript handling
  const handleUserTranscript = (transcript: string) => {
    console.log('Processing user transcript:', transcript);
    
    setTranscript(transcript);
    
    const userVoiceMessage: Message = {
      id: Date.now().toString(),
      content: transcript,
      direction: 'inbound',
      timestamp: new Date(),
      channel: 'web_voice',
    };
    
    setMessages(prev => [...prev, userVoiceMessage]);
    setTimeout(scrollToBottom, 100);
    
    // Store in database
    fetch('/api/realtime/voice-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        transcript: transcript,
        messageType: 'user'
      })
    }).catch(err => console.error('Failed to store user voice message:', err));
  };

  const handleAITranscript = (transcript: string) => {
    console.log('Processing AI transcript:', transcript);
    
    const aiVoiceMessage: Message = {
      id: Date.now().toString(),
      content: transcript,
      direction: 'outbound',
      timestamp: new Date(),
      channel: 'web_voice',
    };
    
    setMessages(prev => [...prev, aiVoiceMessage]);
    setTimeout(scrollToBottom, 100);
    
    // Store in database
    fetch('/api/realtime/voice-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        aiResponse: transcript,
        messageType: 'assistant'
      })
    }).catch(err => console.error('Failed to store AI voice message:', err));
  };

  // Fixed: Better event handling for OpenAI Realtime
  const handleRealtimeEvent = (serverEvent: any) => {
    console.log('Realtime event:', serverEvent.type, serverEvent);

    switch (serverEvent.type) {
      // Input audio events
      case 'input_audio_buffer.speech_started':
        console.log('Speech started');
        setIsListening(true);
        break;
        
      case 'input_audio_buffer.speech_stopped':
        console.log('Speech stopped');
        setIsListening(false);
        break;

      case 'input_audio_buffer.committed':
        console.log('Audio buffer committed');
        break;

      // Conversation item events for user transcription
      case 'conversation.item.created':
        if (serverEvent.item?.type === 'message' && 
            serverEvent.item?.role === 'user') {
          console.log('User message item created:', serverEvent.item);
        }
        break;

      case 'conversation.item.input_audio_transcription.completed':
        if (serverEvent.transcript && serverEvent.transcript.trim()) {
          console.log('User transcript completed:', serverEvent.transcript);
          handleUserTranscript(serverEvent.transcript);
        }
        break;

      case 'conversation.item.input_audio_transcription.failed':
        console.error('User transcription failed:', serverEvent.error);
        break;

      // Response generation events
      case 'response.created':
        console.log('Response created:', serverEvent.response.id);
        break;

      case 'response.output_item.added':
        console.log('Response output item added');
        break;

      case 'response.content_part.added':
        if (serverEvent.part?.type === 'audio') {
          console.log('Audio response part added');
        }
        break;

      // AI transcript events - Fixed with refs
      case 'response.audio_transcript.delta':
        if (serverEvent.delta) {
          aiTranscriptRef.current += serverEvent.delta;
          setAiTranscript(aiTranscriptRef.current);
        }
        break;

      case 'response.audio_transcript.done':
        const fullTranscript = serverEvent.transcript || aiTranscriptRef.current;
        if (fullTranscript && fullTranscript.trim()) {
          console.log('AI transcript completed:', fullTranscript);
          handleAITranscript(fullTranscript);
          aiTranscriptRef.current = '';
          setAiTranscript('');
        }
        break;

      // Audio playback events
      case 'response.audio.delta':
        setIsSpeaking(true);
        break;

      case 'response.audio.done':
        setIsSpeaking(false);
        break;

      // Response completion
      case 'response.done':
        console.log('Response completed');
        break;

      // Error handling
      case 'error':
        console.error('Realtime API error:', serverEvent.error);
        setError(serverEvent.error?.message || 'Unknown error');
        break;

      default:
        console.log('Unhandled event type:', serverEvent.type);
    }
  };

  // ElevenLabs voice chat functions
  const initializeElevenLabsConnection = async () => {
    try {
      setConnectionState('connecting');
      setError(null);

      // Get signed URL from our backend
      const signedUrlResponse = await fetch(`/api/voice/elevenlabs/signed-url?userId=${userId}`);

      if (!signedUrlResponse.ok) {
        const errorData = await signedUrlResponse.json();
        throw new Error(errorData.error || 'Failed to get signed URL');
      }

      const { signedUrl, agentId, dynamicVariables } = await signedUrlResponse.json();
      
      if (!signedUrl) {
        throw new Error('No signed URL received');
      }

      console.log('✅ Got ElevenLabs signed URL, initializing SDK with variables:', dynamicVariables);
      
      // Import ElevenLabs SDK dynamically
      const { Conversation } = await import('@elevenlabs/client');
      
      // Initialize the conversation using the signed URL with dynamic variables
      const conversation = await Conversation.startSession({
        signedUrl: signedUrl,
        dynamicVariables: dynamicVariables,
        onConnect: () => {
          console.log('✅ ElevenLabs connected');
          setConnectionState('connected');
          setError(null);
        },
        onDisconnect: () => {
          console.log('🔌 ElevenLabs disconnected');
          setConnectionState('disconnected');
        },
        onMessage: (message) => {
          console.log('💬 ElevenLabs message:', message);
          // Handle conversation transcription here
        },
        onError: (error) => {
          console.error('❌ ElevenLabs error:', error);
          const errorMessage = error.toString();
          
          if (errorMessage.includes('WebSocket is already in CLOSING or CLOSED state')) {
            console.log('🔄 WebSocket state error, attempting reconnection...');
            setConnectionState('disconnected');
          } else if (errorMessage.includes('Failed to connect') || errorMessage.includes('Connection failed')) {
            console.log('🔄 Connection failed, marking as disconnected for retry...');
            setConnectionState('disconnected');
          } else {
            setError(errorMessage);
            setConnectionState('error');
          }
        },
        onStatusChange: (status) => {
          console.log('🔄 ElevenLabs status:', status);
          const statusStr = typeof status === 'object' ? status.status : status;
          if (statusStr === 'connected') {
            setConnectionState('connected');
            setError(null);
          } else if (statusStr === 'disconnected') {
            setConnectionState('disconnected');
          } else if (statusStr === 'connecting') {
            setConnectionState('connecting');
          }
        },
        onModeChange: (mode) => {
          console.log('🎤 ElevenLabs mode:', mode);
          const modeStr = typeof mode === 'object' ? mode.mode : mode;
          setIsListening(modeStr === 'listening');
          setIsSpeaking(modeStr === 'speaking');
        },
      });

      conversationRef.current = conversation;

    } catch (error: any) {
      console.error('ElevenLabs initialization error:', error);
      setError(error.message || 'Failed to connect to ElevenLabs');
      setConnectionState('error');
    }
  };

  // Fixed: OpenAI Realtime voice chat functions with improved settings
  const initializeOpenAIConnection = async () => {
    try {
      setConnectionState('connecting');
      setError(null);

      // Clear any existing transcripts
      aiTranscriptRef.current = '';
      userTranscriptRef.current = '';
      setAiTranscript('');
      setTranscript('');

      const sessionResponse = await fetch('/api/realtime/session');
      if (!sessionResponse.ok) {
        throw new Error(`Failed to get session: ${sessionResponse.statusText}`);
      }
      const sessionData = await sessionResponse.json();

      const contextResponse = await fetch(`/api/realtime/context/${userId}`);
      const userContext = contextResponse.ok ? await contextResponse.json() : null;

      // Fixed: Add STUN server for better connection reliability
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });
      peerConnectionRef.current = pc;

      pc.ontrack = (event) => {
        if (audioElementRef.current) {
          audioElementRef.current.srcObject = event.streams[0];
          audioElementRef.current.play().catch(e => console.error('Audio play error:', e));
        }
      };

      // Fixed: Improved audio configuration with fallback
      let stream;
      try {
        // Try with optimal settings first
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            // Removed sampleRate and channelCount for better compatibility
          }
        });
      } catch (err) {
        // Fallback to basic audio if optimal settings fail
        console.warn('Failed with optimal audio settings, trying basic:', err);
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      
      localStreamRef.current = stream;

      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        pc.addTrack(audioTrack, stream);
        
        audioTrack.onended = () => {
          setError('Microphone access was lost');
        };
      } else {
        throw new Error('No audio track found in stream');
      }

      // Fixed: Better data channel configuration
      const dataChannel = pc.createDataChannel('oai-events', {
        ordered: true
      });
      dataChannelRef.current = dataChannel;

      dataChannel.onopen = () => {
        console.log('Data channel opened');
        setConnectionState('connected');

        // Fixed: Improved session configuration with better VAD settings
        const sessionConfig = {
          type: "session.update",
          session: {
            instructions: `You are an AI conference assistant for the Bellmondo Summit 2025. 
            
            IMPORTANT: Wait for the user to speak first. Do NOT initiate conversation automatically. Only respond when the user asks a question or makes a statement.

            CONFERENCE AGENDA (Current Time Context):
            Day 1 - August 25, 2025 "AI & Innovation"
            • 9:00-9:45 AM: Welcome Keynote - Dr. Jane Doe (Main Auditorium)
            • 10:00-10:45 AM: AI in Healthcare Panel - Multiple Speakers (Room A)  
            • 11:00-11:45 AM: Future of Technology - Prof. John Smith (Main Auditorium)
            • 2:00-2:45 PM: Machine Learning Workshop - Dr. Sarah Johnson (Lab 1)
            • 3:00-3:45 PM: Networking Session (Lobby)
            • 4:00-4:45 PM: Startup Pitch Competition (Main Auditorium)
            
            Day 2 - August 26, 2025 "Digital Transformation"
            • 9:00-9:45 AM: Digital Strategy Keynote - CEO Mike Brown (Main Auditorium)
            • 10:00-10:45 AM: Cloud Computing Deep Dive - Tech Team (Room B)
            • 11:00-11:45 AM: Cybersecurity Panel - Security Experts (Room A)
            • 2:00-2:45 PM: Innovation Lab Tour (Building C)
            • 3:00-3:45 PM: One-on-One Mentoring (Various Rooms)
            • 4:00-4:45 PM: Closing Ceremony (Main Auditorium)
            
            Help with session info, schedules, speakers, networking, and conference questions. Keep responses natural and conversational for voice interaction.`,
            voice: "alloy",
            turn_detection: {
              type: "server_vad",
              threshold: 0.5,          // Fixed: Much more sensitive threshold
              prefix_padding_ms: 300,  // Fixed: Better padding for natural speech
              silence_duration_ms: 500 // Fixed: Faster response time
            },
            input_audio_transcription: {
              model: "whisper-1"
            }
          }
        };

        dataChannel.send(JSON.stringify(sessionConfig));
      };

      // Fixed: Use improved event handling
      dataChannel.onmessage = (event) => {
        try {
          const serverEvent = JSON.parse(event.data);
          handleRealtimeEvent(serverEvent);
        } catch (err) {
          console.error('Error parsing server event:', err);
        }
      };

      dataChannel.onerror = (error) => {
        console.error('Data channel error:', error);
        setError('Data channel error');
        setConnectionState('error');
      };

      pc.onconnectionstatechange = () => {
        console.log('Connection state changed:', pc.connectionState);
        if (pc.connectionState === 'connected') {
          setConnectionState('connected');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setConnectionState('error');
          setError('WebRTC connection failed');
        } else if (pc.connectionState === 'connecting') {
          setConnectionState('connecting');
        }
      };

      pc.onicecandidate = (event) => {
        console.log('ICE candidate:', event.candidate);
      };

      pc.ondatachannel = (event) => {
        console.log('Received data channel from OpenAI:', event.channel.label);
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const rtcResponse = await fetch(`https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${sessionData.client_secret.value}`,
          'Content-Type': 'application/sdp'
        },
        body: offer.sdp
      });

      if (rtcResponse.ok) {
        const answerSdp = await rtcResponse.text();
        await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
      } else {
        const errorText = await rtcResponse.text();
        console.error('WebRTC negotiation failed:', errorText);
        throw new Error(`Failed to establish WebRTC connection: ${rtcResponse.status}`);
      }
      
    } catch (err) {
      console.error('Connection error:', err);
      
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Microphone access denied. Please allow microphone permission and try again.');
        } else if (err.name === 'NotFoundError') {
          setError('No microphone found. Please check your audio devices.');
        } else {
          setError(err.message || 'Connection failed');
        }
      } else {
        setError('Connection failed');
      }
      
      setConnectionState('error');
    }
  };

  const disconnectVoice = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    
    if (dataChannelRef.current) {
      dataChannelRef.current.close();
      dataChannelRef.current = null;
    }
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    if (conversationRef.current) {
      conversationRef.current.endSession();
      conversationRef.current = null;
    }

    // Clear transcript refs
    aiTranscriptRef.current = '';
    userTranscriptRef.current = '';

    setConnectionState('disconnected');
    setIsListening(false);
    setIsSpeaking(false);
    setTranscript('');
    setAiTranscript('');
    setError(null);
  };

  useEffect(() => {
    return () => {
      disconnectVoice();
    };
  }, []);

  const toggleVoiceChat = () => {
    if (connectionState === 'disconnected') {
      if (voiceModel === 'elevenlabs') {
        initializeElevenLabsConnection();
      } else {
        initializeOpenAIConnection();
      }
    } else {
      disconnectVoice();
    }
  };

  const getVoiceModelDisplayName = () => {
    return voiceModel === 'elevenlabs' ? 'ElevenLabs' : 'OpenAI Realtime';
  };

  // Debug function for transcript issues
  const debugTranscriptIssues = () => {
    console.log('=== TRANSCRIPT DEBUG INFO ===');
    console.log('Connection State:', connectionState);
    console.log('Is Listening:', isListening);
    console.log('Is Speaking:', isSpeaking);
    console.log('Current Transcript:', transcript);
    console.log('Current AI Transcript:', aiTranscript);
    console.log('AI Transcript Ref:', aiTranscriptRef.current);
    console.log('Data Channel State:', dataChannelRef.current?.readyState);
    console.log('Peer Connection State:', peerConnectionRef.current?.connectionState);
    
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        console.log('Audio Track Settings:', audioTrack.getSettings());
        console.log('Audio Track Enabled:', audioTrack.enabled);
        console.log('Audio Track Ready State:', audioTrack.readyState);
      }
    }
    console.log('=============================');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col h-[600px]">
        <div className="p-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Conference Assistant</h3>
              <div className="flex items-center space-x-2 mt-1">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-sm text-gray-600">Online • REST API Active</span>
                {connectionState === 'connected' && (
                  <Badge variant="outline" className="bg-green-100 text-green-700">
                    Voice Connected ({getVoiceModelDisplayName()})
                  </Badge>
                )}
                {isTestUser && debugMode && (
                  <Badge variant="outline" className="bg-orange-100 text-orange-700">
                    Debug Mode
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex space-x-2">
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
              {isTestUser && debugMode && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={debugTranscriptIssues}
                  className="bg-blue-100 text-blue-700"
                >
                  Debug Transcripts
                </Button>
              )}
            </div>
          </div>
        </div>

        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4" style={{ maxHeight: '450px' }}>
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
                    <Mic className="w-3 h-3" />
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
                    const timePattern = /(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})/;
                    const timeMatch = line.match(timePattern);
                    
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

        {/* Voice status indicators */}
        {connectionState === 'connected' && (
          <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 flex items-center justify-center space-x-4">
            <Badge variant={isListening ? 'default' : 'secondary'} className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-blue-400 animate-pulse' : 'bg-gray-400'}`}></div>
              <span>Listening</span>
            </Badge>
            <Badge variant={isSpeaking ? 'default' : 'secondary'} className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${isSpeaking ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></div>
              <span>Speaking</span>
            </Badge>
            <Badge variant="outline" className="text-xs">
              {getVoiceModelDisplayName()}
            </Badge>
          </div>
        )}

        {/* Input area with both text and voice */}
        <div className="p-4 border-t border-gray-200 flex-shrink-0">
          <div className="flex space-x-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message... or use voice chat"
              disabled={isLoading}
              className="flex-1"
            />
            <Button onClick={handleSendMessage} size="sm" disabled={isLoading}>
              <Send className="h-4 w-4" />
            </Button>
            <Button 
              onClick={toggleVoiceChat} 
              size="sm" 
              variant={connectionState === 'connected' ? 'destructive' : 'default'}
              className={connectionState === 'connected' ? 'bg-red-500 hover:bg-red-600' : ''}
              disabled={isLoading}
              title={`Voice Chat (${getVoiceModelDisplayName()})`}
            >
              {connectionState === 'connected' ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </Button>
          </div>
          
          {/* Voice connection status */}
          {error && (
            <div className="mt-2 bg-red-50 border border-red-200 rounded-lg p-2">
              <p className="text-xs text-red-800">{error}</p>
            </div>
          )}
          
          {connectionState === 'connecting' && (
            <div className="mt-2 bg-blue-50 border border-blue-200 rounded-lg p-2">
              <p className="text-xs text-blue-800 flex items-center">
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                Connecting to {getVoiceModelDisplayName()}...
              </p>
            </div>
          )}

          {/* Voice model info */}
          <div className="mt-2 text-xs text-gray-500 flex items-center justify-center">
            <Volume2 className="w-3 h-3 mr-1" />
            Voice Model: {getVoiceModelDisplayName()}
          </div>
        </div>
      </div>

      {/* Debug Panel (only for test users) */}
      {isTestUser && debugMode && lastDebugInfo && (
        <div className="fixed bottom-4 right-4 w-80 max-h-96 z-50 overflow-hidden shadow-lg">
          <SimpleDebugPanel 
            debugInfo={lastDebugInfo}
            isVisible={debugMode}
          />
        </div>
      )}

      {/* Hidden audio element for voice playback */}
      <audio 
        ref={audioElementRef} 
        autoPlay 
        playsInline
        style={{ display: 'none' }}
      />
    </div>
  );
}

// Extend the Window interface for TypeScript
declare global {
  interface Window {
    ElevenLabsConversationSDK: any;
  }
}
