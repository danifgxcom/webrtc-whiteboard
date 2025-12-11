import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useSignaling } from './useSignaling';
import { SignalingMessageType } from '@whiteboard/shared';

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
  close = vi.fn(() => {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  });

  constructor(public url: string) {
    // Simulate async connection
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.();
    }, 0);
  }
}

global.WebSocket = MockWebSocket as any;

describe('useSignaling', () => {
  const mockUrl = 'ws://localhost:3001';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  describe('Connection Management', () => {
    it('should initialize with disconnected state', () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      expect(result.current.isConnected).toBe(false);
      expect(result.current.client).toBe(null);
      expect(result.current.peers.size).toBe(0);
    });

    it('should connect to signaling server', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      expect(result.current.client).not.toBe(null);
    });

    it('should create only one client instance', async () => {
      const { result, rerender } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const firstClient = result.current.client;

      // Force re-render
      rerender();

      expect(result.current.client).toBe(firstClient);
    });

    it('should cleanup on unmount', async () => {
      const { result, unmount } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      unmount();

      expect(ws?.close).toHaveBeenCalled();
    });

    it('should reconnect when URL changes', async () => {
      const { result, rerender } = renderHook(
        ({ url }) => useSignaling(url),
        { initialProps: { url: 'ws://localhost:3001' } }
      );

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const firstClient = result.current.client;

      // Change URL
      rerender({ url: 'ws://localhost:3002' });

      await waitFor(() => {
        expect(result.current.client).not.toBe(firstClient);
      });
    });
  });

  describe('Peer Management', () => {
    it('should add peer when PEER_JOINED message received', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      // Simulate PEER_JOINED message
      act(() => {
        ws?.onmessage?.({
          data: JSON.stringify({
            type: SignalingMessageType.PEER_JOINED,
            payload: { peerId: 'peer-123' },
          }),
        });
      });

      await waitFor(() => {
        expect(result.current.peers.has('peer-123')).toBe(true);
      });
    });

    it('should remove peer when PEER_LEFT message received', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      // Add peer first
      act(() => {
        ws?.onmessage?.({
          data: JSON.stringify({
            type: SignalingMessageType.PEER_JOINED,
            payload: { peerId: 'peer-123' },
          }),
        });
      });

      await waitFor(() => {
        expect(result.current.peers.has('peer-123')).toBe(true);
      });

      // Remove peer
      act(() => {
        ws?.onmessage?.({
          data: JSON.stringify({
            type: SignalingMessageType.PEER_LEFT,
            payload: { peerId: 'peer-123' },
          }),
        });
      });

      await waitFor(() => {
        expect(result.current.peers.has('peer-123')).toBe(false);
      });
    });

    it('should handle multiple peers', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      // Add multiple peers
      act(() => {
        ['peer-1', 'peer-2', 'peer-3'].forEach(peerId => {
          ws?.onmessage?.({
            data: JSON.stringify({
              type: SignalingMessageType.PEER_JOINED,
              payload: { peerId },
            }),
          });
        });
      });

      await waitFor(() => {
        expect(result.current.peers.size).toBe(3);
        expect(result.current.peers.has('peer-1')).toBe(true);
        expect(result.current.peers.has('peer-2')).toBe(true);
        expect(result.current.peers.has('peer-3')).toBe(true);
      });
    });
  });

  describe('Room Operations', () => {
    it('should join room when connected', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      act(() => {
        result.current.joinRoom('room-123', 'my-peer-id');
      });

      expect(ws?.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: SignalingMessageType.JOIN_ROOM,
          payload: { roomId: 'room-123', peerId: 'my-peer-id' },
        })
      );
    });

    it('should warn when joining before connected', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() => useSignaling(mockUrl));

      // Try to join immediately (not connected yet)
      act(() => {
        result.current.joinRoom('room-123', 'my-peer-id');
      });

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Attempted to join room before signaling client was connected')
      );

      consoleSpy.mockRestore();
    });

    it('should leave room', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      act(() => {
        result.current.leaveRoom('room-123', 'my-peer-id');
      });

      expect(ws?.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: SignalingMessageType.LEAVE_ROOM,
          payload: { roomId: 'room-123', peerId: 'my-peer-id' },
        })
      );
    });
  });

  describe('Message Handling', () => {
    it('should send messages through client', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      const testMessage = {
        type: SignalingMessageType.OFFER,
        from: 'peer-1',
        to: 'peer-2',
        payload: { sdp: 'test' },
      };

      act(() => {
        result.current.sendMessage(testMessage);
      });

      expect(ws?.send).toHaveBeenCalledWith(JSON.stringify(testMessage));
    });

    it('should register message handlers', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const handler = vi.fn();

      act(() => {
        result.current.onMessage(handler);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      // Send file-related message (which onMessage listens to)
      act(() => {
        ws?.onmessage?.({
          data: JSON.stringify({
            type: SignalingMessageType.FILE_UPLOADED,
            payload: { fileId: 'file-123' },
          }),
        });
      });

      await waitFor(() => {
        expect(handler).toHaveBeenCalled();
      });
    });
  });

  describe('React Strict Mode Compatibility', () => {
    it('should handle double mount without creating duplicate clients', async () => {
      // Simulate React Strict Mode by mounting, unmounting, and remounting
      const { result: result1, unmount: unmount1 } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result1.current.isConnected).toBe(true);
      });

      const firstClient = result1.current.client;
      unmount1();

      // Remount
      const { result: result2 } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result2.current.isConnected).toBe(true);
      });

      const secondClient = result2.current.client;

      // Should create new client after unmount
      expect(secondClient).not.toBe(firstClient);
      expect(secondClient).not.toBe(null);
    });

    it('should not update state after unmount', async () => {
      const { result, unmount } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      // Unmount before message arrives
      unmount();

      // Try to send message after unmount (should not throw error)
      expect(() => {
        ws?.onmessage?.({
          data: JSON.stringify({
            type: SignalingMessageType.PEER_JOINED,
            payload: { peerId: 'late-peer' },
          }),
        });
      }).not.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle WebSocket errors without crashing', async () => {
      const { result } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const client = result.current.client;
      const ws = (client as any)?.ws as MockWebSocket;

      // Trigger error - should not crash
      expect(() => {
        ws?.onerror?.(new Error('Simulated error'));
      }).not.toThrow();

      // Hook should remain functional
      expect(result.current.client).not.toBe(null);
    });

    it('should remain stable with callbacks', async () => {
      const { result, rerender } = renderHook(() => useSignaling(mockUrl));

      await waitFor(() => {
        expect(result.current.isConnected).toBe(true);
      });

      const firstJoinRoom = result.current.joinRoom;
      const firstSendMessage = result.current.sendMessage;

      // Force re-render
      rerender();

      // Callbacks should be memoized (same reference if dependencies haven't changed)
      // Note: joinRoom changes with isConnected, sendMessage doesn't depend on anything
      expect(result.current.sendMessage).toBe(firstSendMessage);
    });
  });
});
