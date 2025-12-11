import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { SignalingClient } from './signaling-client';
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
  close = vi.fn();

  constructor(public url: string) {
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.();
    }, 0);
  }
}

global.WebSocket = MockWebSocket as any;

describe('SignalingClient', () => {
  let client: SignalingClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new SignalingClient('ws://localhost:3001');
  });

  afterEach(() => {
    client.disconnect();
  });

  it('should connect to WebSocket server', async () => {
    await client.connect();
    expect(client.connectionState).toBe('connected');
  });

  it('should send join room message', async () => {
    await client.connect();
    const ws = (client as any).ws;

    client.joinRoom('room-123', 'peer-456');

    expect(ws.send).toHaveBeenCalledWith(
      JSON.stringify({
        type: SignalingMessageType.JOIN_ROOM,
        payload: { roomId: 'room-123', peerId: 'peer-456' },
      })
    );
  });

  it('should send leave room message', async () => {
    await client.connect();
    const ws = (client as any).ws;

    client.leaveRoom('room-123', 'peer-456');

    expect(ws.send).toHaveBeenCalledWith(
      JSON.stringify({
        type: SignalingMessageType.LEAVE_ROOM,
        payload: { roomId: 'room-123', peerId: 'peer-456' },
      })
    );
  });

  it('should handle incoming messages', async () => {
    await client.connect();

    const handler = vi.fn();
    client.on(SignalingMessageType.PEER_JOINED, handler);

    const message = {
      type: SignalingMessageType.PEER_JOINED,
      payload: { peerId: 'peer-789' },
    };

    // Simulate incoming message
    const ws = (client as any).ws;
    ws.onmessage?.({ data: JSON.stringify(message) });

    expect(handler).toHaveBeenCalledWith(message);
  });

  it('should remove event handler', async () => {
    await client.connect();

    const handler = vi.fn();
    client.on(SignalingMessageType.PEER_JOINED, handler);
    client.off(SignalingMessageType.PEER_JOINED, handler);

    const message = {
      type: SignalingMessageType.PEER_JOINED,
      payload: { peerId: 'peer-789' },
    };

    const ws = (client as any).ws;
    ws.onmessage?.({ data: JSON.stringify(message) });

    expect(handler).not.toHaveBeenCalled();
  });

  it('should disconnect from server', async () => {
    await client.connect();
    const ws = (client as any).ws;

    client.disconnect();

    expect(ws.close).toHaveBeenCalled();
  });
});
