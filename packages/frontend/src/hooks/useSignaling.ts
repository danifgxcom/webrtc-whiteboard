import { useEffect, useRef, useState, useCallback } from 'react';
import { SignalingClient } from '../services/signaling-client';
import { SignalingMessageType, PeerJoinedMessage, PeerLeftMessage } from '@whiteboard/shared';

export interface UseSignalingResult {
  client: SignalingClient | null;
  isConnected: boolean;
  peers: Set<string>;
  joinRoom: (roomId: string, peerId: string) => void;
  leaveRoom: (roomId: string, peerId: string) => void;
  sendMessage: (message: any) => void;
  onMessage: (handler: (message: any) => void) => void;
}

export function useSignaling(url: string): UseSignalingResult {
  const clientRef = useRef<SignalingClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [peers, setPeers] = useState<Set<string>>(new Set());

  useEffect(() => {
    let didCancel = false; // Flag to prevent state updates on unmounted component

    // Only create a new client if one doesn't exist for this instance
    // This check is crucial for strict mode to prevent double creation
    if (!clientRef.current) {
      const newClient = new SignalingClient(url);
      clientRef.current = newClient;

      newClient.on(SignalingMessageType.PEER_JOINED, (message) => {
        if (!didCancel) {
          const peerJoinedMsg = message as PeerJoinedMessage;
          setPeers((prev) => new Set(prev).add(peerJoinedMsg.payload.peerId));
        }
      });

      newClient.on(SignalingMessageType.PEER_LEFT, (message) => {
        if (!didCancel) {
          const peerLeftMsg = message as PeerLeftMessage;
          setPeers((prev) => {
            const newSet = new Set(prev);
            newSet.delete(peerLeftMsg.payload.peerId);
            return newSet;
          });
        }
      });

      newClient.connect()
        .then(() => {
          if (!didCancel) {
            setIsConnected(true);
          }
        })
        .catch((error) => {
          if (!didCancel) {
            console.error('Failed to connect to signaling server:', error);
            setIsConnected(false);
          }
        });
    }

    return () => {
      didCancel = true; // Set flag to prevent further state updates
      // The clientRef.current should only be disconnected if it's the one created by this effect.
      // In strict mode, the client is created, then cleanup runs, then client is created again.
      // We need to ensure the *correct* client is disconnected.
      // A more robust approach might be to store the client instance directly in the cleanup closure.
      if (clientRef.current) {
        clientRef.current.disconnect();
        clientRef.current = null; // Clear the ref on cleanup
      }
      setIsConnected(false);
      setPeers(new Set());
    };
  }, [url]); // Dependency on url

  const joinRoom = useCallback((roomId: string, peerId: string) => {
    if (clientRef.current && isConnected) {
      clientRef.current.joinRoom(roomId, peerId);
    } else {
      console.warn('Attempted to join room before signaling client was connected.');
    }
  }, [isConnected]);

  const leaveRoom = useCallback((roomId: string, peerId: string) => {
    clientRef.current?.leaveRoom(roomId, peerId);
  }, []);

  const sendMessage = useCallback((message: any) => {
    clientRef.current?.send(message);
  }, []);

  const onMessage = useCallback((handler: (message: any) => void) => {
    if (!clientRef.current) return;

    // Listen to all message types that aren't handled by specific listeners
    const messageTypes = [
      SignalingMessageType.FILE_UPLOADED,
      SignalingMessageType.FILE_LIST,
      SignalingMessageType.FILE_DATA,
    ];

    messageTypes.forEach((type) => {
      // Remove any previous listeners for this type to avoid duplicates
      clientRef.current?.removeAllListeners(type);
      clientRef.current?.on(type, handler);
    });
  }, []);

  return {
    client: clientRef.current,
    isConnected,
    peers,
    joinRoom,
    leaveRoom,
    sendMessage,
    onMessage,
  };
}
