import { Room, ExtendedWebSocket } from '../types/index.js';
import { isValidRoomId, isValidPeerId } from '@whiteboard/shared';

export class RoomManager {
  private rooms: Map<string, Room> = new Map();

  /**
   * Creates a new room or returns existing one
   */
  createRoom(roomId: string): Room {
    if (!isValidRoomId(roomId)) {
      throw new Error('Invalid room ID');
    }

    const existingRoom = this.rooms.get(roomId);
    if (existingRoom) {
      return existingRoom;
    }

    const room: Room = {
      id: roomId,
      peers: new Map(),
      createdAt: Date.now(),
    };

    this.rooms.set(roomId, room);
    return room;
  }

  /**
   * Gets a room by ID
   */
  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  /**
   * Adds a peer to a room
   */
  addPeerToRoom(roomId: string, peerId: string, ws: ExtendedWebSocket): void {
    if (!isValidPeerId(peerId)) {
      throw new Error('Invalid peer ID');
    }

    const room = this.getRoom(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    if (room.peers.has(peerId)) {
      throw new Error('Peer already in room');
    }

    ws.peerId = peerId;
    ws.roomId = roomId;
    room.peers.set(peerId, ws);
  }

  /**
   * Removes a peer from a room
   */
  removePeerFromRoom(roomId: string, peerId: string): void {
    const room = this.getRoom(roomId);
    if (!room) {
      return;
    }

    room.peers.delete(peerId);

    // Remove empty rooms
    if (room.peers.size === 0) {
      this.rooms.delete(roomId);
    }
  }

  /**
   * Gets all peers in a room except the specified peer
   */
  getOtherPeersInRoom(roomId: string, excludePeerId: string): ExtendedWebSocket[] {
    const room = this.getRoom(roomId);
    if (!room) {
      return [];
    }

    return Array.from(room.peers.entries())
      .filter(([peerId]) => peerId !== excludePeerId)
      .map(([, ws]) => ws);
  }

  /**
   * Gets a peer by ID in a specific room
   */
  getPeerInRoom(roomId: string, peerId: string): ExtendedWebSocket | undefined {
    const room = this.getRoom(roomId);
    if (!room) {
      return undefined;
    }

    return room.peers.get(peerId);
  }

  /**
   * Gets all room IDs
   */
  getRoomIds(): string[] {
    return Array.from(this.rooms.keys());
  }

  /**
   * Gets number of peers in a room
   */
  getRoomSize(roomId: string): number {
    const room = this.getRoom(roomId);
    return room ? room.peers.size : 0;
  }

  /**
   * Gets all rooms with their stats
   */
  getAllRooms(): Array<{
    roomId: string;
    peerCount: number;
    createdAt: number;
    peers: string[];
  }> {
    return Array.from(this.rooms.entries()).map(([roomId, room]) => ({
      roomId,
      peerCount: room.peers.size,
      createdAt: room.createdAt,
      peers: Array.from(room.peers.keys()),
    }));
  }

  /**
   * Closes a room and disconnects all peers
   */
  closeRoom(roomId: string): boolean {
    const room = this.getRoom(roomId);
    if (!room) {
      return false;
    }

    // Disconnect all peers
    for (const ws of room.peers.values()) {
      ws.close();
    }

    // Remove the room
    this.rooms.delete(roomId);
    console.log(`[RoomManager] Closed room ${roomId}`);
    return true;
  }

  /**
   * Get server statistics
   */
  getStats(): {
    totalRooms: number;
    totalPeers: number;
  } {
    let totalPeers = 0;
    for (const room of this.rooms.values()) {
      totalPeers += room.peers.size;
    }

    return {
      totalRooms: this.rooms.size,
      totalPeers,
    };
  }
}
