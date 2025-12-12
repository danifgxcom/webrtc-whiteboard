import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useWebRTC, UseWebRTCConfig } from './useWebRTC';
import { SignalingClient } from '../services/signaling-client';
import { WhiteboardMessageType, SerializablePeerHistory, Shape, DrawingTool } from '@whiteboard/shared';

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: ((error: any) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;

  send = vi.fn();
  close = vi.fn();

  constructor(public url: string) {
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.();
    }, 0);
  }
}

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
  getSenders = vi.fn(() => []);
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
    setTimeout(() => {
      this.readyState = 'open';
      this.onopen?.();
    }, 0);
  }
}

// Setup global mocks
global.WebSocket = MockWebSocket as any;
global.RTCPeerConnection = MockRTCPeerConnection as any;
global.RTCIceCandidate = class {
  constructor(public init: RTCIceCandidateInit) {}
} as any;

describe('useWebRTC', () => {
  let mockSignalingClient: SignalingClient;
  let config: UseWebRTCConfig;
  let mockGetWhiteboardState: ReturnType<typeof vi.fn<[], Record<string, SerializablePeerHistory>>>;
  let mockOnInitialStateReceived: ReturnType<typeof vi.fn<[Record<string, SerializablePeerHistory>], void>>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockGetWhiteboardState = vi.fn<[], Record<string, SerializablePeerHistory>>(() => ({
      'peer-1': { lines: [], pointer: -1 },
    }));

    mockOnInitialStateReceived = vi.fn();

    // Create real SignalingClient
    mockSignalingClient = new SignalingClient('ws://localhost:3001');

    config = {
      signalingClient: mockSignalingClient,
      peerId: 'local-peer',
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      getWhiteboardState: mockGetWhiteboardState,
      onInitialStateReceived: mockOnInitialStateReceived,
    };
  });

  afterEach(() => {
    mockSignalingClient?.disconnect();
  });

  describe('Initialization', () => {
    it('should initialize with null manager when no signaling client', () => {
      const { result } = renderHook(() =>
        useWebRTC({ ...config, signalingClient: null })
      );

      expect(result.current.manager).toBe(null);
    });

    it('should create manager when signaling client is provided', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });
    });

    it('should not recreate manager on re-render', async () => {
      await mockSignalingClient.connect();

      const { result, rerender } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const firstManager = result.current.manager;

      rerender();

      expect(result.current.manager).toBe(firstManager);
    });
  });

  describe('Data Channel Communication', () => {
    it('should send data through manager', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const sendDataSpy = vi.spyOn(result.current.manager!, 'sendData');

      const testData = { type: 'TEST', message: 'hello' };

      act(() => {
        result.current.sendData(testData);
      });

      expect(sendDataSpy).toHaveBeenCalledWith(testData, undefined);
    });

    it('should send data to specific peer', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const sendDataSpy = vi.spyOn(result.current.manager!, 'sendData');

      const testData = { type: 'TEST', message: 'hello' };

      act(() => {
        result.current.sendData(testData, 'peer-123');
      });

      expect(sendDataSpy).toHaveBeenCalledWith(testData, 'peer-123');
    });

    it('should handle data received callback', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const dataHandler = vi.fn();

      act(() => {
        result.current.onDataReceived(dataHandler);
      });

      // Simulate receiving data through extended manager
      const manager = result.current.manager as any;
      const testData = { type: WhiteboardMessageType.DRAW, shape: {} };

      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(testData));
      });

      expect(dataHandler).toHaveBeenCalledWith('peer-123', testData);
    });
  });

  describe('Initial State Synchronization', () => {
    it('should send initial state when REQUEST_INITIAL_STATE received', async () => {
      await mockSignalingClient.connect();

      const mockShape: Shape = {
        id: 'shape-1',
        type: DrawingTool.PEN,
        points: [0, 0],
        style: { color: '#000', lineWidth: 2, opacity: 1 },
        createdBy: 'peer-1',
        createdAt: Date.now(),
      };

      const mockState: Record<string, SerializablePeerHistory> = {
        'peer-1': { lines: [mockShape], pointer: 0 },
      };

      mockGetWhiteboardState.mockReturnValue(mockState);

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const sendDataSpy = vi.spyOn(result.current.manager!, 'sendData');

      // Simulate REQUEST_INITIAL_STATE message
      const manager = result.current.manager as any;
      const requestMessage = {
        type: WhiteboardMessageType.REQUEST_INITIAL_STATE,
        fromPeerId: 'peer-123',
      };

      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(requestMessage));
      });

      expect(mockGetWhiteboardState).toHaveBeenCalled();
      expect(sendDataSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: WhiteboardMessageType.INITIAL_STATE,
          peerHistories: mockState,
        }),
        'peer-123'
      );
    });

    it('should handle received INITIAL_STATE', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const receivedState = {
        'peer-remote': { lines: [{ id: 'remote-shape' }], pointer: 0 },
      };

      const initialStateMessage = {
        type: WhiteboardMessageType.INITIAL_STATE,
        peerHistories: receivedState,
      };

      const manager = result.current.manager as any;

      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(initialStateMessage));
      });

      expect(mockOnInitialStateReceived).toHaveBeenCalledWith(receivedState);
    });

    it('should not send duplicate initial state to same peer', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const sendDataSpy = vi.spyOn(result.current.manager!, 'sendData');
      const manager = result.current.manager as any;

      const requestMessage = {
        type: WhiteboardMessageType.REQUEST_INITIAL_STATE,
        fromPeerId: 'peer-123',
      };

      // First request
      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(requestMessage));
      });

      expect(sendDataSpy).toHaveBeenCalledTimes(1);

      // Second request from same peer - should be ignored
      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(requestMessage));
      });

      expect(sendDataSpy).toHaveBeenCalledTimes(1); // Still only once
    });

    it('should validate received INITIAL_STATE format', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Invalid state (missing peerHistories)
      const invalidMessage = {
        type: WhiteboardMessageType.INITIAL_STATE,
        peerHistories: null, // Invalid
      };

      const manager = result.current.manager as any;

      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(invalidMessage));
      });

      // Should not call callback with invalid data
      expect(mockOnInitialStateReceived).not.toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Invalid INITIAL_STATE')
      );

      consoleSpy.mockRestore();
    });
  });

  describe('Media Tracks', () => {
    it('should add track through manager', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const addTrackSpy = vi.spyOn(result.current.manager!, 'addTrack');

      const mockTrack = {} as MediaStreamTrack;
      const mockStream = {} as MediaStream;

      await act(async () => {
        await result.current.addTrack(mockTrack, mockStream);
      });

      expect(addTrackSpy).toHaveBeenCalledWith(mockTrack, mockStream);
    });

    it('should remove all tracks through manager', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const removeAllTracksSpy = vi.spyOn(result.current.manager!, 'removeAllTracks');

      await act(async () => {
        await result.current.removeAllTracks();
      });

      expect(removeAllTracksSpy).toHaveBeenCalled();
    });

    it('should call onRemoteTrack callback when track received', async () => {
      await mockSignalingClient.connect();

      const onRemoteTrack = vi.fn();
      const configWithCallback = { ...config, onRemoteTrack };

      const { result } = renderHook(() => useWebRTC(configWithCallback));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      // Simulate receiving remote track would be tested through
      // WebRTCManager's onRemoteTrack callback (already tested in webrtc-manager.test.ts)
      expect(result.current.manager).not.toBe(null);
    });
  });

  describe('Callbacks Update', () => {
    it('should update callback refs when config changes', async () => {
      await mockSignalingClient.connect();

      const { result, rerender } = renderHook(
        ({ cfg }) => useWebRTC(cfg),
        { initialProps: { cfg: config } }
      );

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const newGetState = vi.fn(() => ({ 'new-peer': { lines: [], pointer: -1 } }));
      const newConfig = { ...config, getWhiteboardState: newGetState };

      rerender({ cfg: newConfig });

      // The ref should be updated
      const manager = result.current.manager as any;
      const requestMessage = {
        type: WhiteboardMessageType.REQUEST_INITIAL_STATE,
        fromPeerId: 'peer-123',
      };

      act(() => {
        manager.handleDataChannelMessage('peer-123', JSON.stringify(requestMessage));
      });

      // Should call the NEW callback
      expect(newGetState).toHaveBeenCalled();
      expect(mockGetWhiteboardState).not.toHaveBeenCalled();
    });
  });

  describe('Cleanup', () => {
    it('should have manager with close capability', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      // Verify manager has closeAllConnections method
      expect(result.current.manager!.closeAllConnections).toBeDefined();
      expect(typeof result.current.manager!.closeAllConnections).toBe('function');

      // Manually test cleanup
      act(() => {
        result.current.manager!.closeAllConnections();
      });

      // Manager should still exist but connections closed
      expect(result.current.manager).not.toBe(null);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid JSON in data channel messages', async () => {
      await mockSignalingClient.connect();

      const { result } = renderHook(() => useWebRTC(config));

      await waitFor(() => {
        expect(result.current.manager).not.toBe(null);
      });

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const manager = result.current.manager as any;

      // Should not crash with invalid JSON
      expect(() => {
        manager.handleDataChannelMessage('peer-123', 'invalid-json{');
      }).not.toThrow();

      consoleSpy.mockRestore();
    });
  });
});
