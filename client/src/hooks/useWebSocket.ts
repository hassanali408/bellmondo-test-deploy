import { useEffect, useRef, useState } from 'react';

interface WSMessage {
  type: string;
  data: any;
}

export function useWebSocket(onMessage?: (message: WSMessage) => void) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const connect = () => {
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          setConnected(true);
          setError(null);
          console.log('WebSocket connected');
        };

        ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            onMessage?.(message);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };

        ws.onclose = (event) => {
          setConnected(false);
          console.log('WebSocket disconnected', event.code, event.reason);
          
          // Don't reconnect if it was a clean close or if there's an auth error
          if (event.code !== 1000 && event.code !== 1001 && event.code !== 4001) {
            setTimeout(connect, 3000); // Reconnect after 3 seconds
          }
        };

        ws.onerror = (error) => {
          setError('WebSocket connection failed');
          console.error('WebSocket error:', error);
        };

      } catch (error) {
        setError('Failed to create WebSocket connection');
        console.error('WebSocket creation error:', error);
      }
    };

    connect();

    return () => {
      if (wsRef.current) {
        wsRef.current.close(1000, 'Component unmounting');
      }
    };
  }, []);  // Remove onMessage from dependencies to prevent reconnections

  const send = (message: WSMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket is not connected');
    }
  };

  return { connected, error, send };
}
