import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface VoiceChatProps {
  userId: string;
  userName?: string;
}

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

export default function VoiceChat({ userId, userName }: VoiceChatProps) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState<string>('');
  const [aiTranscript, setAiTranscript] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const initializeConnection = async () => {
    try {
      setConnectionState('connecting');
      setError(null);

      // Get ephemeral token from server
      const sessionResponse = await fetch('/api/realtime/session');
      if (!sessionResponse.ok) {
        throw new Error('Failed to get realtime session');
      }
      const sessionData = await sessionResponse.json();

      // Get user context for personalized responses
      const contextResponse = await fetch(`/api/realtime/context/${userId}`);
      const userContext = contextResponse.ok ? await contextResponse.json() : null;

      // Create WebRTC peer connection
      const pc = new RTCPeerConnection();
      peerConnectionRef.current = pc;

      // Handle incoming audio from OpenAI
      pc.ontrack = (event) => {
        console.log('Received audio track from OpenAI');
        if (audioElementRef.current) {
          audioElementRef.current.srcObject = event.streams[0];
          audioElementRef.current.play().catch(e => console.error('Audio play error:', e));
        }
      };

      // Request microphone permission and get user's audio stream
      console.log('Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 24000, // OpenAI Realtime API expects 24kHz
          channelCount: 1
        } 
      });
      
      console.log('Microphone access granted, audio stream obtained');
      localStreamRef.current = stream;

      // Add microphone track to WebRTC connection
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        console.log('Adding audio track to peer connection');
        pc.addTrack(audioTrack, stream);
        
        // Monitor microphone activity
        audioTrack.onended = () => {
          console.log('Microphone track ended');
          setError('Microphone access was lost');
        };
      } else {
        throw new Error('No audio track found in stream');
      }

      // Create data channel for OpenAI events (must be named 'oai-events')
      const dataChannel = pc.createDataChannel('oai-events');
      dataChannelRef.current = dataChannel;

      dataChannel.onopen = () => {
        console.log('Data channel opened');
        setConnectionState('connected');

        // Send initial response to greet the user
        setTimeout(() => {
          const initialResponse = {
            type: "response.create",
            response: {
              modalities: ["text", "audio"]
            }
          };
          dataChannel.send(JSON.stringify(initialResponse));
        }, 500);

        // Send session configuration
        const sessionConfig = {
          type: "session.update",
          session: {
            instructions: `You are an AI conference assistant for the Bellmondo Summit 2025. 
            
            IMPORTANT: This is the start of a NEW voice conversation. Begin by greeting ${userName || 'the user'} warmly and introducing yourself as their conference AI assistant. Ask how you can help them with the conference today.

            CONFERENCE AGENDA (Current Time Context):
            Day 1 - March 15, 2025 "AI & Innovation"
            • 9:00-9:45 AM: Welcome Keynote - Dr. Jane Doe (Main Auditorium)
            • 10:00-10:45 AM: AI in Healthcare Panel - Multiple Speakers (Room A)  
            • 11:00-11:45 AM: Future of Technology - Prof. John Smith (Main Auditorium)
            • 2:00-2:45 PM: Machine Learning Workshop - Dr. Sarah Johnson (Lab 1)
            • 3:00-3:45 PM: Networking Session (Lobby)
            • 4:00-4:45 PM: Startup Pitch Competition (Main Auditorium)
            
            Day 2 - March 16, 2025 "Digital Transformation"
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
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 200
            },
            input_audio_transcription: {
              model: "whisper-1"
            }
          }
        };

        dataChannel.send(JSON.stringify(sessionConfig));
      };

      dataChannel.onmessage = (event) => {
        try {
          const serverEvent = JSON.parse(event.data);
          console.log('Received event:', serverEvent.type);

          switch (serverEvent.type) {
            case 'input_audio_buffer.speech_started':
              setIsListening(true);
              break;
            case 'input_audio_buffer.speech_stopped':
              setIsListening(false);
              break;
            case 'response.audio.delta':
              // Audio is handled via WebRTC track
              setIsSpeaking(true);
              break;
            case 'response.audio.done':
              setIsSpeaking(false);
              break;
            case 'response.audio_transcript.delta':
              // Handle AI transcript updates - accumulate the transcript
              if (serverEvent.delta) {
                setAiTranscript(prev => prev + serverEvent.delta);
              }
              break;
            case 'response.audio_transcript.done':
              // Handle complete AI transcript and store in database
              if (serverEvent.transcript || aiTranscript) {
                const fullTranscript = serverEvent.transcript || aiTranscript;
                console.log('AI transcript completed:', fullTranscript);
                
                // Store AI response in database
                fetch('/api/realtime/voice-message', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId,
                    realtimeSessionId: sessionData.id,
                    aiResponse: fullTranscript,
                    messageType: 'assistant'
                  })
                }).catch(err => console.error('Failed to store AI voice message:', err));
                
                // Reset AI transcript for next response
                setAiTranscript('');
              }
              break;
            case 'response.function_call_arguments.done':
              // Handle tool/function call completion
              if (serverEvent.call_id && serverEvent.name && serverEvent.arguments) {
                console.log('Function call completed:', serverEvent.name, serverEvent.arguments);
                
                const toolCall = {
                  id: serverEvent.call_id,
                  type: 'function',
                  function: {
                    name: serverEvent.name,
                    arguments: serverEvent.arguments
                  }
                };
                
                // Send tool call with AI response
                fetch('/api/realtime/voice-message', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId,
                    realtimeSessionId: sessionData.id,
                    aiResponse: `[Function call: ${serverEvent.name}]`,
                    messageType: 'assistant',
                    toolCalls: [toolCall]
                  })
                }).catch(err => console.error('Failed to store tool call:', err));
              }
              break;
            case 'session.created':
              console.log('Session created successfully');
              break;
            case 'session.updated':
              console.log('Session updated successfully');
              break;
            case 'conversation.item.input_audio_transcription.completed':
              if (serverEvent.transcript) {
                setTranscript(serverEvent.transcript);
                console.log('User transcript:', serverEvent.transcript);
                
                // Store user voice message in database
                fetch('/api/realtime/voice-message', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    userId,
                    realtimeSessionId: sessionData.id,
                    transcript: serverEvent.transcript,
                    messageType: 'user'
                  })
                }).catch(err => console.error('Failed to store user voice message:', err));
              }
              break;
            case 'error':
              setError(serverEvent.error?.message || 'Unknown error');
              break;
          }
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
        console.log('WebRTC connection state:', pc.connectionState);
        if (pc.connectionState === 'connected') {
          console.log('WebRTC peer connection established');
          setConnectionState('connected');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          console.log('WebRTC connection failed or disconnected');
          setConnectionState('error');
          setError('WebRTC connection failed');
        } else if (pc.connectionState === 'connecting') {
          console.log('WebRTC connection in progress...');
          setConnectionState('connecting');
        }
      };

      pc.onicecandidate = (event) => {
        console.log('ICE candidate:', event.candidate);
      };

      pc.ondatachannel = (event) => {
        console.log('Received data channel from OpenAI:', event.channel.label);
      };

      // Create and exchange offers/answers with OpenAI Realtime API
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Create WebRTC connection with OpenAI using session data
      console.log('Negotiating WebRTC connection with OpenAI...');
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
        console.log('Received SDP answer from OpenAI');
        await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
        console.log('WebRTC connection established with OpenAI');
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

  const disconnect = () => {
    // Clean up connections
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

    setConnectionState('disconnected');
    setIsListening(false);
    setIsSpeaking(false);
    setTranscript('');
    setError(null);
  };

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  const getConnectionStatusColor = () => {
    switch (connectionState) {
      case 'connected': return 'bg-green-500';
      case 'connecting': return 'bg-yellow-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionState) {
      case 'connected': return 'Voice AI Connected';
      case 'connecting': return 'Connecting...';
      case 'error': return 'Connection Failed';
      default: return 'Voice Chat Available';
    }
  };

  return (
    <Card className="bg-white rounded-xl shadow-lg border border-gray-200">
      <CardContent className="p-6">
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center space-x-3">
            <div className={`w-3 h-3 rounded-full ${getConnectionStatusColor()}`}></div>
            <h3 className="text-lg font-semibold text-gray-900">Voice Assistant</h3>
          </div>
          
          <p className="text-sm text-gray-600">{getConnectionStatusText()}</p>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Voice Activity Indicators */}
          {connectionState === 'connected' && (
            <div className="flex justify-center space-x-4">
              <Badge variant={isListening ? 'default' : 'secondary'} className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-blue-400 animate-pulse' : 'bg-gray-400'}`}></div>
                <span>Listening</span>
              </Badge>
              <Badge variant={isSpeaking ? 'default' : 'secondary'} className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${isSpeaking ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></div>
                <span>Speaking</span>
              </Badge>
            </div>
          )}

          {/* Transcript Display */}
          {transcript && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <strong>You said:</strong> {transcript}
              </p>
            </div>
          )}

          {/* Connection Controls */}
          <div className="space-y-3">
            {connectionState === 'disconnected' ? (
              <Button onClick={initializeConnection} className="w-full">
                <i className="fas fa-microphone mr-2"></i>
                Start Voice Chat
              </Button>
            ) : connectionState === 'connecting' ? (
              <Button disabled className="w-full">
                <i className="fas fa-spinner fa-spin mr-2"></i>
                Connecting...
              </Button>
            ) : (
              <Button onClick={disconnect} variant="destructive" className="w-full">
                <i className="fas fa-phone-slash mr-2"></i>
                End Voice Chat
              </Button>
            )}
          </div>

          <div className="text-xs text-gray-500 space-y-1">
            <p>• Speak naturally - AI will respond in real-time</p>
            <p>• Ask about sessions, schedules, or networking</p>
            <p>• Your conversation continues across all channels</p>
            {connectionState === 'disconnected' && (
              <p className="text-orange-600">• Microphone access required for voice chat</p>
            )}
          </div>
        </div>

        {/* Hidden audio element for playback */}
        <audio 
          ref={audioElementRef} 
          autoPlay 
          playsInline
          style={{ display: 'none' }}
        />
      </CardContent>
    </Card>
  );
}