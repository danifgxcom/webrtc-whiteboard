/**
 * Peer connection state
 */
export enum PeerConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  FAILED = 'failed',
}

/**
 * Peer information
 */
export interface PeerInfo {
  id: string;
  connectionState: PeerConnectionState;
  connectedAt?: number;
}

/**
 * Room information
 */
export interface RoomInfo {
  id: string;
  peers: Map<string, PeerInfo>;
  createdAt: number;
}

/**
 * Data channel message types
 */
export enum DataChannelMessageType {
  DRAWING_ACTION = 'drawing-action',
  CURSOR_POSITION = 'cursor-position',
  FILE_TRANSFER = 'file-transfer',
  CHAT = 'chat',
}

/**
 * Data channel message
 */
export interface DataChannelMessage {
  type: DataChannelMessageType;
  payload: unknown;
  timestamp: number;
}

/**
 * Cursor position message
 */
export interface CursorPositionMessage extends DataChannelMessage {
  type: DataChannelMessageType.CURSOR_POSITION;
  payload: {
    x: number;
    y: number;
    peerId: string;
  };
}
