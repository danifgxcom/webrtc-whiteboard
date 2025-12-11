import {
  SignalingMessageType,
  OfferMessage,
  AnswerMessage,
  IceCandidateMessage,
} from '@whiteboard/shared';
import { SignalingClient } from './signaling-client';

export interface WebRTCManagerConfig {
  signalingClient: SignalingClient;
  peerId: string;
  iceServers: RTCIceServer[];
  onDataChannelOpen?: (peerId: string) => void; // New callback
  onRemoteTrack?: (peerId: string, stream: MediaStream) => void; // New callback for remote tracks
}

export class WebRTCManager {
  private peerConnections = new Map<string, RTCPeerConnection>();
  private dataChannels = new Map<string, RTCDataChannel>();
  private config: WebRTCManagerConfig;

  constructor(config: WebRTCManagerConfig) {
    this.config = config;
    this.setupSignalingHandlers();
  }

  /**
   * Creates a peer connection and sends offer to remote peer
   */
  async createOffer(remotePeerId: string): Promise<void> {
    const pc = this.createPeerConnection(remotePeerId);
    const dataChannel = pc.createDataChannel('data');
    this.setupDataChannel(remotePeerId, dataChannel);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const message: OfferMessage = {
      type: SignalingMessageType.OFFER,
      from: this.config.peerId,
      to: remotePeerId,
      payload: offer,
    };

    this.config.signalingClient.send(message);
  }

  /**
   * Handles incoming offer from remote peer
   */
  async handleOffer(remotePeerId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    try {
      const pc = this.createPeerConnection(remotePeerId);

      // Check if we're already in the middle of a negotiation
      if (pc.signalingState !== 'stable' && pc.signalingState !== 'have-remote-offer') {
        console.warn(`[WebRTCManager] Ignoring offer from ${remotePeerId}, signaling state is ${pc.signalingState}`);
        return;
      }

      await pc.setRemoteDescription(offer);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const message: AnswerMessage = {
        type: SignalingMessageType.ANSWER,
        from: this.config.peerId,
        to: remotePeerId,
        payload: answer,
      };

      this.config.signalingClient.send(message);
    } catch (error) {
      console.error(`[WebRTCManager] Error handling offer from ${remotePeerId}:`, error);
    }
  }

  /**
   * Handles incoming answer from remote peer
   */
  async handleAnswer(remotePeerId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    try {
      const pc = this.peerConnections.get(remotePeerId);
      if (!pc) {
        console.error(`[WebRTCManager] No peer connection found for ${remotePeerId}`);
        return;
      }

      // Only accept answer if we're in the right state
      if (pc.signalingState !== 'have-local-offer') {
        console.warn(`[WebRTCManager] Ignoring answer from ${remotePeerId}, signaling state is ${pc.signalingState}`);
        return;
      }

      await pc.setRemoteDescription(answer);
      console.log(`[WebRTCManager] Successfully set remote description (answer) for ${remotePeerId}`);
    } catch (error) {
      console.error(`[WebRTCManager] Error handling answer from ${remotePeerId}:`, error);
    }
  }

  /**
   * Handles incoming ICE candidate from remote peer
   */
  async handleIceCandidate(remotePeerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    try {
      const pc = this.peerConnections.get(remotePeerId);
      if (!pc) {
        console.warn(`[WebRTCManager] No peer connection found for ${remotePeerId}, ignoring ICE candidate`);
        return;
      }

      // Check if remote description is set before adding ICE candidate
      if (!pc.remoteDescription) {
        console.warn(`[WebRTCManager] Remote description not set for ${remotePeerId}, ignoring ICE candidate`);
        return;
      }

      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      // Silently ignore "Unknown ufrag" errors as they're usually harmless
      if (error instanceof Error && error.message.includes('Unknown ufrag')) {
        console.debug(`[WebRTCManager] Ignoring stale ICE candidate for ${remotePeerId}`);
      } else {
        console.error(`[WebRTCManager] Error adding ICE candidate for ${remotePeerId}:`, error);
      }
    }
  }

  /**
   * Sends data to a specific peer or all peers
   */
  sendData(data: unknown, peerId?: string): void {
    try {
      const message = JSON.stringify(data);

      if (peerId) {
        const channel = this.dataChannels.get(peerId);
        if (channel) {
          if (channel.readyState === 'open') {
            try {
              channel.send(message);
            } catch (error) {
              console.error(`[WebRTCManager] Error sending data to ${peerId}:`, error);
            }
          } else {
            console.warn(`[WebRTCManager] Data channel to ${peerId} is not open. Current state: ${channel.readyState}`);
          }
        } else {
          console.warn(`[WebRTCManager] No data channel found for peer ${peerId}.`);
        }
      } else {
        // Broadcast to all peers
        this.dataChannels.forEach((channel, remotePeerId) => {
          if (channel.readyState === 'open') {
            try {
              channel.send(message);
            } catch (error) {
              console.error(`[WebRTCManager] Error broadcasting to ${remotePeerId}:`, error);
            }
          } else {
            console.warn(`[WebRTCManager] Data channel to ${remotePeerId} is not open for broadcast. Current state: ${channel.readyState}`);
          }
        });
      }
    } catch (error) {
      console.error('[WebRTCManager] Error serializing data:', error);
    }
  }

  /**
   * Adds a media track to all peer connections and renegotiates
   */
  async addTrack(track: MediaStreamTrack, stream: MediaStream): Promise<void> {
    const promises: Promise<void>[] = [];

    this.peerConnections.forEach((pc, peerId) => {
      const promise = (async () => {
        try {
          // Check if track already exists
          const senders = pc.getSenders();
          const trackExists = senders.some(sender => sender.track?.id === track.id);

          if (!trackExists) {
            pc.addTrack(track, stream);

            // Create new offer and send it
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);

            const message: OfferMessage = {
              type: SignalingMessageType.OFFER,
              from: this.config.peerId,
              to: peerId,
              payload: offer,
            };

            this.config.signalingClient.send(message);
          }
        } catch (error) {
          console.error(`[WebRTCManager] Error adding track to peer ${peerId}:`, error);
        }
      })();

      promises.push(promise);
    });

    await Promise.all(promises);
  }

  /**
   * Removes all tracks from peer connections and renegotiates
   */
  async removeAllTracks(): Promise<void> {
    const promises: Promise<void>[] = [];

    this.peerConnections.forEach((pc, peerId) => {
      const promise = (async () => {
        try {
          const senders = pc.getSenders();
          let removedAny = false;

          senders.forEach(sender => {
            if (sender.track) {
              try {
                pc.removeTrack(sender);
                removedAny = true;
              } catch (error) {
                console.error(`[WebRTCManager] Error removing track from peer ${peerId}:`, error);
              }
            }
          });

          // Only renegotiate if we actually removed tracks
          if (removedAny) {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);

            const message: OfferMessage = {
              type: SignalingMessageType.OFFER,
              from: this.config.peerId,
              to: peerId,
              payload: offer,
            };

            this.config.signalingClient.send(message);
          }
        } catch (error) {
          console.error(`[WebRTCManager] Error in removeAllTracks for peer ${peerId}:`, error);
        }
      })();

      promises.push(promise);
    });

    await Promise.all(promises);
  }

  /**
   * Gets the peer connection for a specific peer
   */
  getPeerConnection(peerId: string): RTCPeerConnection | undefined {
    return this.peerConnections.get(peerId);
  }

  /**
   * Closes connection with a specific peer
   */
  closePeerConnection(peerId: string): void {
    const pc = this.peerConnections.get(peerId);
    if (pc) {
      pc.close();
      this.peerConnections.delete(peerId);
    }

    const dc = this.dataChannels.get(peerId);
    if (dc) {
      dc.close();
      this.dataChannels.delete(peerId);
    }
  }

  /**
   * Closes all peer connections
   */
  closeAllConnections(): void {
    this.peerConnections.forEach((pc) => pc.close());
    this.dataChannels.forEach((dc) => dc.close());
    this.peerConnections.clear();
    this.dataChannels.clear();
  }

  /**
   * Gets data channel for a peer
   */
  getDataChannel(peerId: string): RTCDataChannel | undefined {
    return this.dataChannels.get(peerId);
  }

  /**
   * Creates a new peer connection or returns existing one
   */
  private createPeerConnection(remotePeerId: string): RTCPeerConnection {
    // Check if connection already exists
    const existingPc = this.peerConnections.get(remotePeerId);
    if (existingPc && existingPc.connectionState !== 'closed' && existingPc.connectionState !== 'failed') {
      console.log(`[WebRTCManager] Reusing existing connection for ${remotePeerId}, state: ${existingPc.connectionState}`);
      return existingPc;
    }

    // Clean up old connection if it exists but is closed/failed
    if (existingPc) {
      console.log(`[WebRTCManager] Cleaning up old connection for ${remotePeerId}`);
      this.closePeerConnection(remotePeerId);
    }

    console.log(`[WebRTCManager] Creating new peer connection for ${remotePeerId}`);
    const pc = new RTCPeerConnection({
      iceServers: this.config.iceServers,
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const message: IceCandidateMessage = {
          type: SignalingMessageType.ICE_CANDIDATE,
          from: this.config.peerId,
          to: remotePeerId,
          payload: event.candidate.toJSON(),
        };
        this.config.signalingClient.send(message);
      }
    };

    pc.ondatachannel = (event) => {
      this.setupDataChannel(remotePeerId, event.channel);
    };

    pc.ontrack = (event) => {
      if (this.config.onRemoteTrack && event.streams[0]) {
        this.config.onRemoteTrack(remotePeerId, event.streams[0]);
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTCManager] Connection state for ${remotePeerId}: ${pc.connectionState}`);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeerConnection(remotePeerId);
      }
    };

    this.peerConnections.set(remotePeerId, pc);
    return pc;
  }

  /**
   * Sets up data channel event handlers
   */
  private setupDataChannel(peerId: string, channel: RTCDataChannel): void {
    channel.onopen = () => {
      this.config.onDataChannelOpen?.(peerId); // Call the new callback
    };

    channel.onclose = () => {
      this.dataChannels.delete(peerId);
    };

    channel.onerror = (error) => {
      console.error(`Data channel error with ${peerId}:`, error);
    };

    channel.onmessage = (event) => {
      // Data will be handled by the application layer
      this.handleDataChannelMessage(peerId, event.data);
    };

    this.dataChannels.set(peerId, channel);
  }

  /**
   * Handles incoming data channel message
   * Override this method or use events to handle messages
   */
  protected handleDataChannelMessage(_peerId: string, _data: string): void {
    // To be implemented by subclass or through events
  }

  /**
   * Sets up signaling message handlers
   */
  private setupSignalingHandlers(): void {
    this.config.signalingClient.on(SignalingMessageType.OFFER, (message) => {
      if (message.type === SignalingMessageType.OFFER && message.from) {
        void this.handleOffer(message.from, message.payload as RTCSessionDescriptionInit);
      }
    });

    this.config.signalingClient.on(SignalingMessageType.ANSWER, (message) => {
      if (message.type === SignalingMessageType.ANSWER && message.from) {
        void this.handleAnswer(message.from, message.payload as RTCSessionDescriptionInit);
      }
    });

    this.config.signalingClient.on(SignalingMessageType.ICE_CANDIDATE, (message) => {
      if (message.type === SignalingMessageType.ICE_CANDIDATE && message.from) {
        void this.handleIceCandidate(message.from, message.payload as RTCIceCandidateInit);
      }
    });
  }
}