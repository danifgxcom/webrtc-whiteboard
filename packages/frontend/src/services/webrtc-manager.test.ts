import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { WebRTCManager, WebRTCManagerConfig } from './webrtc-manager';
import { SignalingClient } from './signaling-client';
import { SignalingMessageType } from '@whiteboard/shared';

// Mock RTCPeerConnection
class MockRTCPeerConnection {
  connectionState: RTCPeerConnectionState = 'new';
  signalingState: RTCSignalingState = 'stable';
  localDescription: RTCSessionDescription | null = null;
  remoteDescription: RTCSessionDescription | null = null;

  onicecandidate: ((event: RTCPeerConnectionIceEvent) => void) | null = null;
  ondatachannel: ((event: RTCDataChannelEvent) => void) | null = null;
  ontrack: ((event: RTCTrackEvent) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;

  createDataChannel = vi.fn((label: string) => new MockRTCDataChannel(label));
  createOffer = vi.fn(async () => ({ type: 'offer', sdp: 'mock-offer-sdp' } as RTCSessionDescriptionInit));
  createAnswer = vi.fn(async () => ({ type: 'answer', sdp: 'mock-answer-sdp' } as RTCSessionDescriptionInit));
  setLocalDescription = vi.fn(async (desc: RTCSessionDescriptionInit) => {
    this.localDescription = desc as RTCSessionDescription;
    this.signalingState = desc.type === 'offer' ? 'have-local-offer' : 'stable';
  });
  setRemoteDescription = vi.fn(async (desc: RTCSessionDescriptionInit) => {
    this.remoteDescription = desc as RTCSessionDescription;
    this.signalingState = desc.type === 'offer' ? 'have-remote-offer' : 'stable';
  });
  addIceCandidate = vi.fn(async () => {});
  addTrack = vi.fn(() => ({ track: null } as RTCRtpSender));
  removeTrack = vi.fn();
  getSenders = vi.fn((): RTCRtpSender[] => []);
  close = vi.fn(() => {
    this.connectionState = 'closed';
  });

  constructor(public config: RTCConfiguration) {}
}

// Mock RTCDataChannel
class MockRTCDataChannel {
  readyState: RTCDataChannelState = 'connecting';
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: ((error: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;

  send = vi.fn();
  close = vi.fn();

  constructor(public label: string) {
    // Simulate async opening
    setTimeout(() => {
      this.readyState = 'open';
      this.onopen?.();
    }, 0);
  }
}

// Mock SignalingClient
class MockSignalingClient {
  send = vi.fn();
  on = vi.fn();
  off = vi.fn();
  removeAllListeners = vi.fn();
}

// Setup global mocks
global.RTCPeerConnection = MockRTCPeerConnection as any;
global.RTCIceCandidate = class {
  constructor(public init: RTCIceCandidateInit) {}
} as any;

describe('WebRTCManager', () => {
  let manager: WebRTCManager;
  let signalingClient: MockSignalingClient;
  let config: WebRTCManagerConfig;

  beforeEach(() => {
    vi.clearAllMocks();
    signalingClient = new MockSignalingClient();
    config = {
      signalingClient: signalingClient as unknown as SignalingClient,
      peerId: 'local-peer',
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    };
    manager = new WebRTCManager(config);
  });

  afterEach(() => {
    manager.closeAllConnections();
  });

  describe('Connection Management', () => {
    it('should create a new peer connection', async () => {
      await manager.createOffer('remote-peer-1');

      const pc = manager.getPeerConnection('remote-peer-1');
      expect(pc).toBeDefined();
      expect(pc?.connectionState).toBe('new');
    });

    it('should reuse existing peer connection', async () => {
      // Create first connection
      await manager.createOffer('remote-peer-1');
      const firstPc = manager.getPeerConnection('remote-peer-1');

      // Try to create again - should reuse
      await manager.handleOffer('remote-peer-1', { type: 'offer', sdp: 'test' });
      const secondPc = manager.getPeerConnection('remote-peer-1');

      expect(firstPc).toBe(secondPc);
    });

    it('should create new connection if old one is closed', async () => {
      // Create and close connection
      await manager.createOffer('remote-peer-1');
      const firstPc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      firstPc.connectionState = 'closed';

      // Should create new one
      await manager.handleOffer('remote-peer-1', { type: 'offer', sdp: 'test' });
      const secondPc = manager.getPeerConnection('remote-peer-1');

      expect(firstPc).not.toBe(secondPc);
    });

    it('should close peer connection', async () => {
      await manager.createOffer('remote-peer-1');
      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;

      manager.closePeerConnection('remote-peer-1');

      expect(pc.close).toHaveBeenCalled();
      expect(manager.getPeerConnection('remote-peer-1')).toBeUndefined();
    });

    it('should close all connections', async () => {
      await manager.createOffer('peer-1');
      await manager.createOffer('peer-2');

      const pc1 = manager.getPeerConnection('peer-1') as unknown as MockRTCPeerConnection;
      const pc2 = manager.getPeerConnection('peer-2') as unknown as MockRTCPeerConnection;

      manager.closeAllConnections();

      expect(pc1.close).toHaveBeenCalled();
      expect(pc2.close).toHaveBeenCalled();
    });
  });

  describe('Offer/Answer Flow', () => {
    it('should create and send offer', async () => {
      await manager.createOffer('remote-peer-1');

      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      expect(pc.createOffer).toHaveBeenCalled();
      expect(pc.setLocalDescription).toHaveBeenCalled();
      expect(signalingClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          type: SignalingMessageType.OFFER,
          from: 'local-peer',
          to: 'remote-peer-1',
        })
      );
    });

    it('should handle incoming offer and send answer', async () => {
      const offer: RTCSessionDescriptionInit = { type: 'offer', sdp: 'test-offer' };

      await manager.handleOffer('remote-peer-1', offer);

      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      expect(pc.setRemoteDescription).toHaveBeenCalledWith(offer);
      expect(pc.createAnswer).toHaveBeenCalled();
      expect(pc.setLocalDescription).toHaveBeenCalled();
      expect(signalingClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          type: SignalingMessageType.ANSWER,
          from: 'local-peer',
          to: 'remote-peer-1',
        })
      );
    });

    it('should ignore offer when not in stable state', async () => {
      await manager.createOffer('remote-peer-1');
      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;

      // Set to non-stable state
      pc.signalingState = 'have-local-offer';

      const offer: RTCSessionDescriptionInit = { type: 'offer', sdp: 'test-offer' };
      await manager.handleOffer('remote-peer-1', offer);

      // Should not process the offer
      expect(pc.setRemoteDescription).not.toHaveBeenCalledWith(offer);
    });

    it('should handle incoming answer', async () => {
      // First create offer
      await manager.createOffer('remote-peer-1');

      const answer: RTCSessionDescriptionInit = { type: 'answer', sdp: 'test-answer' };
      await manager.handleAnswer('remote-peer-1', answer);

      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      expect(pc.setRemoteDescription).toHaveBeenCalledWith(answer);
    });

    it('should ignore answer when not in have-local-offer state', async () => {
      await manager.createOffer('remote-peer-1');
      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;

      // Set to wrong state
      pc.signalingState = 'stable';

      const answer: RTCSessionDescriptionInit = { type: 'answer', sdp: 'test-answer' };
      await manager.handleAnswer('remote-peer-1', answer);

      // Should be ignored (not called with this specific answer)
      const calls = pc.setRemoteDescription.mock.calls;
      expect(calls.every(call => call[0] !== answer)).toBe(true);
    });
  });

  describe('ICE Candidates', () => {
    it('should handle ICE candidate when remote description is set', async () => {
      await manager.createOffer('remote-peer-1');
      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;

      // Set remote description
      pc.remoteDescription = { type: 'answer', sdp: 'test' } as RTCSessionDescription;

      const candidate: RTCIceCandidateInit = { candidate: 'test-candidate' };
      await manager.handleIceCandidate('remote-peer-1', candidate);

      expect(pc.addIceCandidate).toHaveBeenCalled();
    });

    it('should ignore ICE candidate when remote description not set', async () => {
      await manager.createOffer('remote-peer-1');
      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;

      const candidate: RTCIceCandidateInit = { candidate: 'test-candidate' };
      await manager.handleIceCandidate('remote-peer-1', candidate);

      expect(pc.addIceCandidate).not.toHaveBeenCalled();
    });

    it('should handle Unknown ufrag errors gracefully', async () => {
      await manager.createOffer('remote-peer-1');
      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      pc.remoteDescription = { type: 'answer', sdp: 'test' } as RTCSessionDescription;

      // Mock error
      pc.addIceCandidate.mockRejectedValueOnce(new Error('Unknown ufrag (abc123)'));

      const candidate: RTCIceCandidateInit = { candidate: 'test-candidate' };

      // Should not throw
      await expect(manager.handleIceCandidate('remote-peer-1', candidate)).resolves.not.toThrow();
    });
  });

  describe('Data Channel', () => {
    it('should create data channel on offer', async () => {
      await manager.createOffer('remote-peer-1');

      const pc = manager.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      expect(pc.createDataChannel).toHaveBeenCalledWith('data');
    });

    it('should send data to specific peer', async () => {
      await manager.createOffer('remote-peer-1');

      // Wait for data channel to open
      await new Promise(resolve => setTimeout(resolve, 10));

      const testData = { type: 'TEST', message: 'hello' };
      manager.sendData(testData, 'remote-peer-1');

      const channel = manager.getDataChannel('remote-peer-1');
      expect(channel?.send).toHaveBeenCalledWith(JSON.stringify(testData));
    });

    it('should broadcast data to all peers', async () => {
      await manager.createOffer('peer-1');
      await manager.createOffer('peer-2');

      // Wait for data channels to open
      await new Promise(resolve => setTimeout(resolve, 10));

      const testData = { type: 'BROADCAST', message: 'hello all' };
      manager.sendData(testData);

      const channel1 = manager.getDataChannel('peer-1');
      const channel2 = manager.getDataChannel('peer-2');

      expect(channel1?.send).toHaveBeenCalledWith(JSON.stringify(testData));
      expect(channel2?.send).toHaveBeenCalledWith(JSON.stringify(testData));
    });

    it('should not send data when channel is not open', async () => {
      await manager.createOffer('remote-peer-1');

      const channel = manager.getDataChannel('remote-peer-1') as unknown as MockRTCDataChannel;
      channel.readyState = 'connecting';

      const testData = { type: 'TEST' };
      manager.sendData(testData, 'remote-peer-1');

      expect(channel.send).not.toHaveBeenCalled();
    });
  });

  describe('Media Tracks', () => {
    it('should add track to all peer connections', async () => {
      await manager.createOffer('peer-1');
      await manager.createOffer('peer-2');

      const mockTrack = {} as MediaStreamTrack;
      const mockStream = {} as MediaStream;

      await manager.addTrack(mockTrack, mockStream);

      const pc1 = manager.getPeerConnection('peer-1') as unknown as MockRTCPeerConnection;
      const pc2 = manager.getPeerConnection('peer-2') as unknown as MockRTCPeerConnection;

      expect(pc1.addTrack).toHaveBeenCalledWith(mockTrack, mockStream);
      expect(pc2.addTrack).toHaveBeenCalledWith(mockTrack, mockStream);
    });

    it('should not add duplicate track', async () => {
      await manager.createOffer('peer-1');
      const pc = manager.getPeerConnection('peer-1') as unknown as MockRTCPeerConnection;

      const mockTrack = { id: 'track-123' } as MediaStreamTrack;
      const mockStream = {} as MediaStream;

      // Mock getSenders to return existing track
      pc.getSenders.mockReturnValue([
        { track: mockTrack } as RTCRtpSender
      ] as RTCRtpSender[]);

      await manager.addTrack(mockTrack, mockStream);

      expect(pc.addTrack).not.toHaveBeenCalled();
    });

    it('should remove all tracks from all peers', async () => {
      await manager.createOffer('peer-1');
      const pc = manager.getPeerConnection('peer-1') as unknown as MockRTCPeerConnection;

      const mockSender = { track: {} as MediaStreamTrack };
      pc.getSenders.mockReturnValue([mockSender as RTCRtpSender] as RTCRtpSender[]);

      await manager.removeAllTracks();

      expect(pc.removeTrack).toHaveBeenCalledWith(mockSender);
    });
  });

  describe('Callbacks', () => {
    it('should call onDataChannelOpen when channel opens', async () => {
      const onDataChannelOpen = vi.fn();
      const configWithCallback: WebRTCManagerConfig = {
        ...config,
        onDataChannelOpen,
      };

      const managerWithCallback = new WebRTCManager(configWithCallback);
      await managerWithCallback.createOffer('remote-peer-1');

      // Wait for data channel to open
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(onDataChannelOpen).toHaveBeenCalledWith('remote-peer-1');

      managerWithCallback.closeAllConnections();
    });

    it('should call onRemoteTrack when track is received', async () => {
      const onRemoteTrack = vi.fn();
      const configWithCallback: WebRTCManagerConfig = {
        ...config,
        onRemoteTrack,
      };

      const managerWithCallback = new WebRTCManager(configWithCallback);
      await managerWithCallback.createOffer('remote-peer-1');

      const pc = managerWithCallback.getPeerConnection('remote-peer-1') as unknown as MockRTCPeerConnection;
      const mockTrack = {} as MediaStreamTrack;
      const mockStream = {} as MediaStream;

      // Simulate receiving track
      pc.ontrack?.({
        track: mockTrack,
        streams: [mockStream],
      } as unknown as RTCTrackEvent);

      expect(onRemoteTrack).toHaveBeenCalledWith('remote-peer-1', mockStream);

      managerWithCallback.closeAllConnections();
    });
  });
});
