import { WebSocket } from 'ws';

export interface ExtendedWebSocket extends WebSocket {
  peerId?: string;
  roomId?: string;
  isAlive?: boolean;
}

export interface Room {
  id: string;
  peers: Map<string, ExtendedWebSocket>;
  createdAt: number;
}
