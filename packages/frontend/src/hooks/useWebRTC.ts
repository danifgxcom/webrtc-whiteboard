import { useEffect, useRef, useState } from 'react';
import { SignalingClient } from '../services/signaling-client';
import { WebRTCManager, WebRTCManagerConfig } from '../services/webrtc-manager'; // Import WebRTCManagerConfig
import {
  SignalingMessageType,
  PeerJoinedMessage,
  WhiteboardMessageType,
  InitialStateMessage,
  RequestInitialStateMessage,
  SerializablePeerHistory,
} from '@whiteboard/shared';

export interface UseWebRTCConfig {
  signalingClient: SignalingClient | null;
  peerId: string;
  iceServers: RTCIceServer[];
  onDataChannelOpen?: (peerId: string) => void;
  onRemoteTrack?: (peerId: string, stream: MediaStream) => void; // New callback
  getWhiteboardState: () => Record<string, SerializablePeerHistory>; // New prop
  onInitialStateReceived: (state: Record<string, SerializablePeerHistory>) => void; // New prop
}

export interface UseWebRTCResult {
  manager: WebRTCManager | null;
  sendData: (data: unknown, peerId?: string) => void;
  onDataReceived: (handler: (peerId: string, data: unknown) => void) => void;
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => Promise<void>;
  removeAllTracks: () => Promise<void>;
}

export function useWebRTC(config: UseWebRTCConfig): UseWebRTCResult {
  const managerRef = useRef<WebRTCManager | null>(null);
  const dataHandlerRef = useRef<((peerId: string, data: unknown) => void) | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Use refs for callbacks to prevent recreating the manager
  const getWhiteboardStateRef = useRef(config.getWhiteboardState);
  const onInitialStateReceivedRef = useRef(config.onInitialStateReceived);
  const onDataChannelOpenRef = useRef(config.onDataChannelOpen);

  // Track peers that we initiated connection to (we created the offer)
  const initiatedPeersRef = useRef<Set<string>>(new Set());

  // Track peers we've already sent state to
  const stateSentToPeersRef = useRef<Set<string>>(new Set());

  // Update refs when callbacks change
  useEffect(() => {
    getWhiteboardStateRef.current = config.getWhiteboardState;
    onInitialStateReceivedRef.current = config.onInitialStateReceived;
    onDataChannelOpenRef.current = config.onDataChannelOpen;
  }, [config.getWhiteboardState, config.onInitialStateReceived, config.onDataChannelOpen]);

  useEffect(() => {
    if (!config.signalingClient || isInitialized) return;

    class ExtendedWebRTCManager extends WebRTCManager {
      constructor(baseConfig: WebRTCManagerConfig) {
        super(baseConfig);
      }

      protected handleDataChannelMessage(peerId: string, data: string): void {
        try {
          const parsedData = JSON.parse(data);

          if (parsedData.type === WhiteboardMessageType.REQUEST_INITIAL_STATE) {

            // Check if we already sent state to this peer to avoid duplicates
            if (stateSentToPeersRef.current.has(peerId)) {
              return;
            }

            const currentState = getWhiteboardStateRef.current();
            if (currentState && Object.keys(currentState).length > 0) {
              const initialStateMessage: InitialStateMessage = {
                type: WhiteboardMessageType.INITIAL_STATE,
                peerHistories: currentState,
              };
              this.sendData(initialStateMessage, peerId); // Use inherited sendData
              stateSentToPeersRef.current.add(peerId);
            } else {
            }
            return;
          }

          if (parsedData.type === WhiteboardMessageType.INITIAL_STATE) {

            // Validate received state
            if (parsedData.peerHistories && typeof parsedData.peerHistories === 'object') {
              onInitialStateReceivedRef.current(parsedData.peerHistories);
            } else {
              console.error(`[ExtendedWebRTCManager] Invalid INITIAL_STATE received from ${peerId}`);
            }
            return;
          }

          // Pass other messages to the external handler
          if (dataHandlerRef.current) {
            dataHandlerRef.current(peerId, parsedData);
          }
        } catch (error) {
          console.error('Failed to parse data channel message:', error);
        }
      }
    }

    // Create a base config for WebRTCManager
    const baseWebRTCManagerConfig: WebRTCManagerConfig = {
      signalingClient: config.signalingClient,
      peerId: config.peerId,
      iceServers: config.iceServers,
      onRemoteTrack: config.onRemoteTrack,
      onDataChannelOpen: (remotePeerId) => {

        // Add a delay to ensure the data channel is fully ready and stable
        setTimeout(() => {
          // Only send state if WE initiated the connection (we created the offer)
          // This prevents both peers from requesting/sending state simultaneously
          if (initiatedPeersRef.current.has(remotePeerId)) {

            const currentState = getWhiteboardStateRef.current();

            // Always send state message, even if empty (so new peer knows we have nothing)
            const initialStateMessage: InitialStateMessage = {
              type: WhiteboardMessageType.INITIAL_STATE,
              peerHistories: currentState || {},
            };

            // Verify data channel is still open before sending
            const channel = managerRef.current?.getDataChannel(remotePeerId);
            if (channel?.readyState === 'open') {
              managerRef.current?.sendData(initialStateMessage, remotePeerId);
              stateSentToPeersRef.current.add(remotePeerId);
            } else {
              console.error(`[useWebRTC] Data channel not open when trying to send state. State: ${channel?.readyState}`);
            }
          } else {
            // We received the connection, so we request state from the initiator

            const requestMessage: RequestInitialStateMessage = {
              type: WhiteboardMessageType.REQUEST_INITIAL_STATE,
              fromPeerId: config.peerId,
            };

            // Verify data channel is still open before sending
            const channel = managerRef.current?.getDataChannel(remotePeerId);
            if (channel?.readyState === 'open') {
              managerRef.current?.sendData(requestMessage, remotePeerId);
            } else {
              console.error(`[useWebRTC] Data channel not open when trying to request state. State: ${channel?.readyState}`);
            }
          }

          // Call the original onDataChannelOpen if provided
          onDataChannelOpenRef.current?.(remotePeerId);
        }, 250); // Increased delay to ensure channel is fully ready
      },
    };

    const manager = new ExtendedWebRTCManager(baseWebRTCManagerConfig);

    managerRef.current = manager;
    setIsInitialized(true);

    // When a new peer joins, create an offer and track that we initiated this connection
    config.signalingClient.on(SignalingMessageType.PEER_JOINED, (message) => {
      const peerJoinedMsg = message as PeerJoinedMessage;
      const newPeerId = peerJoinedMsg.payload.peerId;

      // Mark that we're initiating the connection to this peer
      initiatedPeersRef.current.add(newPeerId);

      manager.createOffer(newPeerId);
    });

    return () => {
      manager.closeAllConnections();
      initiatedPeersRef.current.clear();
      stateSentToPeersRef.current.clear();
    };
  }, [
    config.signalingClient,
    config.peerId,
    config.iceServers,
    isInitialized,
  ]);

  const sendData = (data: unknown, peerId?: string) => {
    managerRef.current?.sendData(data, peerId);
  };

  const onDataReceived = (handler: (peerId: string, data: unknown) => void) => {
    dataHandlerRef.current = handler;
  };

  const addTrack = async (track: MediaStreamTrack, stream: MediaStream) => {
    await managerRef.current?.addTrack(track, stream);
  };

  const removeAllTracks = async () => {
    await managerRef.current?.removeAllTracks();
  };

  return {
    manager: managerRef.current,
    sendData,
    onDataReceived,
    addTrack,
    removeAllTracks,
  };
}
