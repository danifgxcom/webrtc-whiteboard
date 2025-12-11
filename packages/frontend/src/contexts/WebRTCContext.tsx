import { createContext, useContext, ReactNode, useState, useCallback } from 'react';
import { generatePeerId, generateRoomId } from '@whiteboard/shared';
import { config } from '../config';
import { useSignaling } from '../hooks/useSignaling';
import { useWebRTC } from '../hooks/useWebRTC';
import { SignalingClient } from '../services/signaling-client';
import { WebRTCManager } from '../services/webrtc-manager';

interface WebRTCContextValue {
  // Identity
  peerId: string;
  roomId: string;

  // Signaling
  client: SignalingClient | null;
  isConnected: boolean;
  peers: Set<string>;
  joinRoom: (roomId: string, peerId: string) => void;
  sendMessage: (message: unknown) => void;
  onMessage: (handler: (message: unknown) => void) => void;

  // WebRTC
  manager: WebRTCManager | null;
  sendData: (data: unknown, peerId?: string) => void;
  onDataReceived: (handler: (peerId: string, data: unknown) => void) => void;
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => Promise<void>;
  removeAllTracks: () => Promise<void>;

  // Callbacks
  setOnDataChannelOpen: (callback: ((peerId: string) => void) | undefined) => void;
  setOnRemoteTrack: (callback: ((peerId: string, stream: MediaStream) => void) | undefined) => void;
  setGetWhiteboardState: (callback: (() => Record<string, any>) | undefined) => void;
  setOnInitialStateReceived: (callback: ((state: Record<string, any>) => void) | undefined) => void;
}

const WebRTCContext = createContext<WebRTCContextValue | null>(null);

export function useWebRTCContext() {
  const context = useContext(WebRTCContext);
  if (!context) {
    throw new Error('useWebRTCContext must be used within WebRTCProvider');
  }
  return context;
}

interface WebRTCProviderProps {
  children: ReactNode;
}

export function WebRTCProvider({ children }: WebRTCProviderProps) {
  const [peerId] = useState(() => generatePeerId());
  const [roomId] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('room') || generateRoomId();
  });

  // Callbacks that can be set from outside
  const [onDataChannelOpen, setOnDataChannelOpen] = useState<((peerId: string) => void) | undefined>();
  const [onRemoteTrack, setOnRemoteTrack] = useState<((peerId: string, stream: MediaStream) => void) | undefined>();
  const [getWhiteboardState, setGetWhiteboardState] = useState<(() => Record<string, any>) | undefined>(() => () => ({}));
  const [onInitialStateReceived, setOnInitialStateReceived] = useState<((state: Record<string, any>) => void) | undefined>();

  // Signaling
  const { client, isConnected, peers, joinRoom, sendMessage, onMessage } = useSignaling(
    config.signalingServerUrl
  );

  // WebRTC with callbacks
  const handleDataChannelOpen = useCallback(
    (peerId: string) => {
      onDataChannelOpen?.(peerId);
    },
    [onDataChannelOpen]
  );

  const handleRemoteTrack = useCallback(
    (peerId: string, stream: MediaStream) => {
      onRemoteTrack?.(peerId, stream);
    },
    [onRemoteTrack]
  );

  const handleGetWhiteboardState = useCallback(() => {
    return getWhiteboardState?.() || {};
  }, [getWhiteboardState]);

  const handleInitialStateReceived = useCallback(
    (state: Record<string, any>) => {
      onInitialStateReceived?.(state);
    },
    [onInitialStateReceived]
  );

  const { manager, sendData, onDataReceived, addTrack, removeAllTracks } = useWebRTC({
    signalingClient: client,
    peerId,
    iceServers: config.iceServers,
    onDataChannelOpen: handleDataChannelOpen,
    onRemoteTrack: handleRemoteTrack,
    getWhiteboardState: handleGetWhiteboardState,
    onInitialStateReceived: handleInitialStateReceived,
  });

  const value: WebRTCContextValue = {
    peerId,
    roomId,
    client,
    isConnected,
    peers,
    joinRoom,
    sendMessage,
    onMessage,
    manager,
    sendData,
    onDataReceived,
    addTrack,
    removeAllTracks,
    setOnDataChannelOpen: useCallback((cb) => setOnDataChannelOpen(() => cb), []),
    setOnRemoteTrack: useCallback((cb) => setOnRemoteTrack(() => cb), []),
    setGetWhiteboardState: useCallback((cb) => setGetWhiteboardState(() => cb), []),
    setOnInitialStateReceived: useCallback((cb) => setOnInitialStateReceived(() => cb), []),
  };

  return <WebRTCContext.Provider value={value}>{children}</WebRTCContext.Provider>;
}
