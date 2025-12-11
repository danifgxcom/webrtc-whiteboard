import { RoomManager } from './room-manager.js';
import { ExtendedWebSocket } from '../types/index.js';
import { WebSocket } from 'ws';

describe('RoomManager', () => {
  let roomManager: RoomManager;

  beforeEach(() => {
    roomManager = new RoomManager();
  });

  describe('createRoom', () => {
    it('should create a new room', () => {
      const room = roomManager.createRoom('room-123');
      expect(room.id).toBe('room-123');
      expect(room.peers.size).toBe(0);
      expect(room.createdAt).toBeLessThanOrEqual(Date.now());
    });

    it('should return existing room if already created', () => {
      const room1 = roomManager.createRoom('room-123');
      const room2 = roomManager.createRoom('room-123');
      expect(room1).toBe(room2);
    });

    it('should throw error for invalid room ID', () => {
      expect(() => roomManager.createRoom('')).toThrow('Invalid room ID');
    });
  });

  describe('getRoom', () => {
    it('should return room if exists', () => {
      roomManager.createRoom('room-123');
      const room = roomManager.getRoom('room-123');
      expect(room).toBeDefined();
      expect(room?.id).toBe('room-123');
    });

    it('should return undefined if room does not exist', () => {
      const room = roomManager.getRoom('non-existent');
      expect(room).toBeUndefined();
    });
  });

  describe('addPeerToRoom', () => {
    let mockWs: ExtendedWebSocket;

    beforeEach(() => {
      mockWs = {} as ExtendedWebSocket;
      roomManager.createRoom('room-123');
    });

    it('should add peer to room', () => {
      roomManager.addPeerToRoom('room-123', 'peer-1', mockWs);
      const room = roomManager.getRoom('room-123');
      expect(room?.peers.size).toBe(1);
      expect(mockWs.peerId).toBe('peer-1');
      expect(mockWs.roomId).toBe('room-123');
    });

    it('should throw error for invalid peer ID', () => {
      expect(() => roomManager.addPeerToRoom('room-123', '', mockWs)).toThrow('Invalid peer ID');
    });

    it('should throw error if room does not exist', () => {
      expect(() => roomManager.addPeerToRoom('non-existent', 'peer-1', mockWs)).toThrow(
        'Room not found'
      );
    });

    it('should throw error if peer already in room', () => {
      roomManager.addPeerToRoom('room-123', 'peer-1', mockWs);
      const mockWs2 = {} as ExtendedWebSocket;
      expect(() => roomManager.addPeerToRoom('room-123', 'peer-1', mockWs2)).toThrow(
        'Peer already in room'
      );
    });
  });

  describe('removePeerFromRoom', () => {
    let mockWs: ExtendedWebSocket;

    beforeEach(() => {
      mockWs = {} as ExtendedWebSocket;
      roomManager.createRoom('room-123');
      roomManager.addPeerToRoom('room-123', 'peer-1', mockWs);
    });

    it('should remove peer from room', () => {
      roomManager.removePeerFromRoom('room-123', 'peer-1');
      const room = roomManager.getRoom('room-123');
      expect(room).toBeUndefined(); // Room removed when empty
    });

    it('should not throw if room does not exist', () => {
      expect(() => roomManager.removePeerFromRoom('non-existent', 'peer-1')).not.toThrow();
    });

    it('should remove room when last peer leaves', () => {
      roomManager.removePeerFromRoom('room-123', 'peer-1');
      expect(roomManager.getRoom('room-123')).toBeUndefined();
    });

    it('should keep room when other peers remain', () => {
      const mockWs2 = {} as ExtendedWebSocket;
      roomManager.addPeerToRoom('room-123', 'peer-2', mockWs2);
      roomManager.removePeerFromRoom('room-123', 'peer-1');
      const room = roomManager.getRoom('room-123');
      expect(room).toBeDefined();
      expect(room?.peers.size).toBe(1);
    });
  });

  describe('getOtherPeersInRoom', () => {
    beforeEach(() => {
      roomManager.createRoom('room-123');
    });

    it('should return empty array if room does not exist', () => {
      const peers = roomManager.getOtherPeersInRoom('non-existent', 'peer-1');
      expect(peers).toEqual([]);
    });

    it('should return other peers excluding specified peer', () => {
      const mockWs1 = {} as ExtendedWebSocket;
      const mockWs2 = {} as ExtendedWebSocket;
      const mockWs3 = {} as ExtendedWebSocket;

      roomManager.addPeerToRoom('room-123', 'peer-1', mockWs1);
      roomManager.addPeerToRoom('room-123', 'peer-2', mockWs2);
      roomManager.addPeerToRoom('room-123', 'peer-3', mockWs3);

      const peers = roomManager.getOtherPeersInRoom('room-123', 'peer-1');
      expect(peers).toHaveLength(2);
      expect(peers).toContain(mockWs2);
      expect(peers).toContain(mockWs3);
      expect(peers).not.toContain(mockWs1);
    });
  });

  describe('getPeerInRoom', () => {
    let mockWs: ExtendedWebSocket;

    beforeEach(() => {
      mockWs = {} as ExtendedWebSocket;
      roomManager.createRoom('room-123');
      roomManager.addPeerToRoom('room-123', 'peer-1', mockWs);
    });

    it('should return peer if exists', () => {
      const peer = roomManager.getPeerInRoom('room-123', 'peer-1');
      expect(peer).toBe(mockWs);
    });

    it('should return undefined if peer does not exist', () => {
      const peer = roomManager.getPeerInRoom('room-123', 'peer-999');
      expect(peer).toBeUndefined();
    });

    it('should return undefined if room does not exist', () => {
      const peer = roomManager.getPeerInRoom('non-existent', 'peer-1');
      expect(peer).toBeUndefined();
    });
  });

  describe('getRoomIds', () => {
    it('should return empty array if no rooms', () => {
      expect(roomManager.getRoomIds()).toEqual([]);
    });

    it('should return all room IDs', () => {
      roomManager.createRoom('room-1');
      roomManager.createRoom('room-2');
      roomManager.createRoom('room-3');
      const ids = roomManager.getRoomIds();
      expect(ids).toHaveLength(3);
      expect(ids).toContain('room-1');
      expect(ids).toContain('room-2');
      expect(ids).toContain('room-3');
    });
  });

  describe('getRoomSize', () => {
    it('should return 0 if room does not exist', () => {
      expect(roomManager.getRoomSize('non-existent')).toBe(0);
    });

    it('should return correct room size', () => {
      roomManager.createRoom('room-123');
      expect(roomManager.getRoomSize('room-123')).toBe(0);

      const mockWs1 = {} as ExtendedWebSocket;
      const mockWs2 = {} as ExtendedWebSocket;

      roomManager.addPeerToRoom('room-123', 'peer-1', mockWs1);
      expect(roomManager.getRoomSize('room-123')).toBe(1);

      roomManager.addPeerToRoom('room-123', 'peer-2', mockWs2);
      expect(roomManager.getRoomSize('room-123')).toBe(2);
    });
  });
});
