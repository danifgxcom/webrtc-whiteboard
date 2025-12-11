import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import {
  SignalingMessageType,
  AnySignalingMessage,
  isValidSignalingMessage,
  PeerJoinedMessage,
  PeerLeftMessage,
  ErrorMessage,
  FileUploadedMessage,
  FileListMessage,
} from '@whiteboard/shared';
import { RoomManager } from './room-manager.js';
import { ExtendedWebSocket } from '../types/index.js';
import { FileStorageService } from './file-storage-service.js';

export class SignalingService {
  private wss: WebSocketServer;
  private roomManager: RoomManager;
  private fileStorage: FileStorageService;
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server });
    this.roomManager = new RoomManager();
    this.fileStorage = new FileStorageService();
    this.setupWebSocketServer();
    this.startHeartbeat();
  }

  private setupWebSocketServer(): void {
    this.wss.on('connection', (ws: ExtendedWebSocket) => {
      ws.isAlive = true;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', (data: Buffer) => {
        this.handleMessage(ws, data);
      });

      ws.on('close', () => {
        this.handleDisconnect(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });
  }

  private handleMessage(ws: ExtendedWebSocket, data: Buffer): void {
    try {
      const message = JSON.parse(data.toString());

      if (!isValidSignalingMessage(message)) {
        this.sendError(ws, 'Invalid message format');
        return;
      }

      this.routeMessage(ws, message);
    } catch (error) {
      console.error('Error handling message:', error);
      this.sendError(ws, 'Failed to process message');
    }
  }

  private routeMessage(ws: ExtendedWebSocket, message: AnySignalingMessage): void {
    switch (message.type) {
      case SignalingMessageType.JOIN_ROOM:
        this.handleJoinRoom(ws, message);
        break;
      case SignalingMessageType.LEAVE_ROOM:
        this.handleLeaveRoom(ws, message);
        break;
      case SignalingMessageType.OFFER:
      case SignalingMessageType.ANSWER:
      case SignalingMessageType.ICE_CANDIDATE:
        this.handleSignalingMessage(ws, message);
        break;
      case SignalingMessageType.UPLOAD_FILE:
        this.handleUploadFile(ws, message);
        break;
      case SignalingMessageType.REQUEST_FILE:
        this.handleRequestFile(ws, message);
        break;
      default:
        this.sendError(ws, 'Unknown message type');
    }
  }

  private handleJoinRoom(ws: ExtendedWebSocket, message: AnySignalingMessage): void {
    if (message.type !== SignalingMessageType.JOIN_ROOM) return;

    const { roomId, peerId } = message.payload;

    try {
      const room = this.roomManager.createRoom(roomId);
      this.roomManager.addPeerToRoom(roomId, peerId, ws);

      // Notify other peers about the new peer
      const otherPeers = this.roomManager.getOtherPeersInRoom(roomId, peerId);
      const peerJoinedMessage: PeerJoinedMessage = {
        type: SignalingMessageType.PEER_JOINED,
        payload: { peerId },
      };

      otherPeers.forEach((peer) => {
        this.sendMessage(peer, peerJoinedMessage);
      });

      // Send list of available files to the new peer
      this.sendFileList(ws, roomId);

      console.log(`Peer ${peerId} joined room ${roomId}. Room size: ${room.peers.size}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to join room';
      this.sendError(ws, errorMessage);
    }
  }

  private handleLeaveRoom(ws: ExtendedWebSocket, message: AnySignalingMessage): void {
    if (message.type !== SignalingMessageType.LEAVE_ROOM) return;

    const { roomId, peerId } = message.payload;
    this.removePeerFromRoom(roomId, peerId);
  }

  private handleSignalingMessage(ws: ExtendedWebSocket, message: AnySignalingMessage): void {
    if (
      message.type !== SignalingMessageType.OFFER &&
      message.type !== SignalingMessageType.ANSWER &&
      message.type !== SignalingMessageType.ICE_CANDIDATE
    ) {
      return;
    }

    const { to } = message;
    if (!to || !ws.roomId) {
      this.sendError(ws, 'Invalid signaling message');
      return;
    }

    const targetPeer = this.roomManager.getPeerInRoom(ws.roomId, to);
    if (!targetPeer) {
      this.sendError(ws, 'Target peer not found');
      return;
    }

    this.sendMessage(targetPeer, message);
  }

  private handleDisconnect(ws: ExtendedWebSocket): void {
    if (ws.roomId && ws.peerId) {
      this.removePeerFromRoom(ws.roomId, ws.peerId);
    }
  }

  private removePeerFromRoom(roomId: string, peerId: string): void {
    const otherPeers = this.roomManager.getOtherPeersInRoom(roomId, peerId);
    this.roomManager.removePeerFromRoom(roomId, peerId);

    // Notify other peers about the peer leaving
    const peerLeftMessage: PeerLeftMessage = {
      type: SignalingMessageType.PEER_LEFT,
      payload: { peerId },
    };

    otherPeers.forEach((peer) => {
      this.sendMessage(peer, peerLeftMessage);
    });

    console.log(`Peer ${peerId} left room ${roomId}`);
  }

  private sendMessage(ws: WebSocket, message: AnySignalingMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendError(ws: WebSocket, errorMessage: string): void {
    const error: ErrorMessage = {
      type: SignalingMessageType.ERROR,
      payload: { message: errorMessage },
    };
    this.sendMessage(ws, error);
  }

  private handleUploadFile(ws: ExtendedWebSocket, message: AnySignalingMessage): void {
    if (message.type !== SignalingMessageType.UPLOAD_FILE) return;

    const { roomId, fileId, fileName, fileSize, fileType, fileData, fromPeerId } = message.payload;

    try {
      // Store the file
      const error = this.fileStorage.storeFile({
        fileId,
        fileName,
        fileSize,
        fileType,
        fileData,
        fromPeerId,
        uploadedAt: Date.now(),
        roomId,
      });

      // Check if there was an error
      if (error) {
        this.sendError(ws, error);
        console.log(`[SignalingService] File upload rejected: ${error}`);
        return;
      }

      // Notify uploader
      const uploadedMessage: FileUploadedMessage = {
        type: SignalingMessageType.FILE_UPLOADED,
        payload: {
          fileId,
          fileName,
          fileSize,
          fileType,
          fromPeerId,
          uploadedAt: Date.now(),
        },
      };
      this.sendMessage(ws, uploadedMessage);

      // Notify all other peers in the room
      const otherPeers = this.roomManager.getOtherPeersInRoom(roomId, fromPeerId);
      otherPeers.forEach((peer) => {
        this.sendMessage(peer, uploadedMessage);
      });

      console.log(`[SignalingService] File ${fileName} uploaded to room ${roomId}`);
    } catch (error) {
      console.error('[SignalingService] Error uploading file:', error);
      this.sendError(ws, 'Failed to upload file');
    }
  }

  private handleRequestFile(ws: ExtendedWebSocket, message: AnySignalingMessage): void {
    if (message.type !== SignalingMessageType.REQUEST_FILE) return;

    const { roomId, fileId } = message.payload;

    try {
      const file = this.fileStorage.getFile(roomId, fileId);

      if (!file) {
        this.sendError(ws, 'File not found or expired');
        return;
      }

      // Send file data
      const fileDataMessage: AnySignalingMessage = {
        type: SignalingMessageType.FILE_DATA,
        payload: {
          fileId: file.fileId,
          fileName: file.fileName,
          fileSize: file.fileSize,
          fileType: file.fileType,
          fileData: file.fileData,
          fromPeerId: file.fromPeerId,
        },
      };

      this.sendMessage(ws, fileDataMessage);
      console.log(`[SignalingService] Sent file ${file.fileName} to peer`);
    } catch (error) {
      console.error('[SignalingService] Error requesting file:', error);
      this.sendError(ws, 'Failed to retrieve file');
    }
  }

  private sendFileList(ws: ExtendedWebSocket, roomId: string): void {
    try {
      const files = this.fileStorage.getRoomFiles(roomId);

      const fileListMessage: FileListMessage = {
        type: SignalingMessageType.FILE_LIST,
        payload: {
          files: files.map((f) => ({
            fileId: f.fileId,
            fileName: f.fileName,
            fileSize: f.fileSize,
            fileType: f.fileType,
            fromPeerId: f.fromPeerId,
            uploadedAt: f.uploadedAt,
          })),
        },
      };

      this.sendMessage(ws, fileListMessage);
      console.log(`[SignalingService] Sent file list (${files.length} files) to new peer`);
    } catch (error) {
      console.error('[SignalingService] Error sending file list:', error);
    }
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.wss.clients.forEach((ws: WebSocket) => {
        const extWs = ws as ExtendedWebSocket;
        if (extWs.isAlive === false) {
          this.handleDisconnect(extWs);
          return extWs.terminate();
        }

        extWs.isAlive = false;
        extWs.ping();
      });
    }, 30000); // 30 seconds
  }

  public close(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    this.wss.close();
  }

  // Expose managers for admin API
  public getRoomManager(): RoomManager {
    return this.roomManager;
  }

  public getFileStorage(): FileStorageService {
    return this.fileStorage;
  }
}
