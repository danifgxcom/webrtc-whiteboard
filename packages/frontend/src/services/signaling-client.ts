import {
  AnySignalingMessage,
  SignalingMessageType,
  JoinRoomMessage,
  LeaveRoomMessage,
  isValidSignalingMessage,
} from '@whiteboard/shared';

export type SignalingEventHandler = (message: AnySignalingMessage) => void;

export class SignalingClient {
  private ws: WebSocket | null = null;
  private eventHandlers = new Map<SignalingMessageType, Set<SignalingEventHandler>>();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  constructor(private url: string) {}

  /**
   * Connects to the signaling server
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          this.attemptReconnect();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnects from the signaling server
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Sends a message to the signaling server
   */
  send(message: AnySignalingMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected');
    }

    this.ws.send(JSON.stringify(message));
  }

  /**
   * Joins a room
   */
  joinRoom(roomId: string, peerId: string): void {
    const message: JoinRoomMessage = {
      type: SignalingMessageType.JOIN_ROOM,
      payload: { roomId, peerId },
    };
    this.send(message);
  }

  /**
   * Leaves a room
   */
  leaveRoom(roomId: string, peerId: string): void {
    const message: LeaveRoomMessage = {
      type: SignalingMessageType.LEAVE_ROOM,
      payload: { roomId, peerId },
    };
    this.send(message);
  }

  /**
   * Registers an event handler for a specific message type
   */
  on(type: SignalingMessageType, handler: SignalingEventHandler): void {
    if (!this.eventHandlers.has(type)) {
      this.eventHandlers.set(type, new Set());
    }
    this.eventHandlers.get(type)!.add(handler);
  }

  /**
   * Removes an event handler
   */
  off(type: SignalingMessageType, handler: SignalingEventHandler): void {
    const handlers = this.eventHandlers.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  /**
   * Removes all event handlers for a specific type
   */
  removeAllListeners(type: SignalingMessageType): void {
    this.eventHandlers.delete(type);
  }

  /**
   * Handles incoming messages from the signaling server
   */
  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      if (!isValidSignalingMessage(message)) {
        console.error('Invalid signaling message:', message);
        return;
      }

      const handlers = this.eventHandlers.get(message.type);
      if (handlers) {
        handlers.forEach((handler) => handler(message));
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  }

  /**
   * Attempts to reconnect to the signaling server
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnect attempts reached, stopping reconnection attempts.');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);


    setTimeout(() => {
      this.connect()
        .then(() => {
        })
        .catch((error) => {
          console.error(`Reconnection attempt ${this.reconnectAttempts} failed:`, error);
          // The onclose handler will be triggered, which will call attemptReconnect again if needed.
        });
    }, delay);
  }

  /**
   * Gets the current connection state
   */
  get connectionState(): string {
    if (!this.ws) return 'disconnected';
    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'closing';
      case WebSocket.CLOSED:
        return 'closed';
      default:
        return 'unknown';
    }
  }
}
