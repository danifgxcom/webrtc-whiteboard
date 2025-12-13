# Plan: Room Ownership with Kick Functionality Implementation

**Spec Reference**: [04-room-ownership-v1.0.md](../specs/04-room-ownership-v1.0.md)
**Priority**: P0 (CRITICAL - Security & Moderation)
**Estimated Effort**: 2 weeks (1 developer)
**Dependencies**: Current WebRTC signaling system, room-manager.ts

---

## Overview

Implement room ownership and moderation system enabling the first peer to join a room to become the owner with powers to kick disruptive peers, lock the room, and transfer ownership.

**Key Deliverables**:
1. Backend room ownership tracking and enforcement
2. Extended signaling protocol for moderation actions
3. Frontend RoomSettings UI component
4. Kick confirmation dialogs with reason selection
5. Banned peers management (unban capability)
6. 5-minute owner reconnection grace period
7. Comprehensive testing suite

---

## Architecture Overview

### Current State Analysis

**Backend** (`packages/backend/src/`):
```typescript
// Current Room interface (types/index.ts)
interface Room {
  id: string;
  peers: Map<string, ExtendedWebSocket>;
  createdAt: number;
}

// Current RoomManager (services/room-manager.ts)
class RoomManager {
  createRoom(roomId): Room
  addPeerToRoom(roomId, peerId, ws): void
  removePeerFromRoom(roomId, peerId): void
  getOtherPeersInRoom(roomId, excludePeerId): ExtendedWebSocket[]
}
```

**What's Missing**:
- No ownership tracking
- No kick functionality
- No room lock mechanism
- No grace period for reconnections
- No banned peers list

---

## Implementation Phases

### Week 1: Backend Foundation + Basic Kick

**Goals**:
- Extend Room interface with ownership fields
- Implement core moderation methods
- Update signaling protocol
- Backend validation and security

#### Phase 1.1: Data Model Extension (Day 1)

**File**: `packages/backend/src/types/index.ts`

**Changes**:
```typescript
// Add new types
export enum KickReason {
  DISRUPTIVE = 'Disruptive behavior',
  INAPPROPRIATE = 'Inappropriate content',
  SPAM = 'Spam',
  OTHER = 'Other',
}

export interface KickInfo {
  peerId: string;
  kickedBy: string;
  reason: KickReason;
  timestamp: number;
}

// Extend Room interface
export interface Room {
  id: string;
  peers: Map<string, ExtendedWebSocket>;
  createdAt: number;

  // NEW FIELDS
  ownerId: string;                      // First joiner
  ownerLastSeen: number;                // For grace period
  peerHistory: Set<string>;             // All who ever joined
  locked: boolean;                      // Room lock status
  kickedPeers: Map<string, KickInfo>;   // Banned peers
}
```

**Migration Strategy**:
- Existing rooms in memory will be recreated (ephemeral)
- New fields initialized when room created
- Backward compatible: check field existence before access

#### Phase 1.2: RoomManager Core Methods (Days 2-3)

**File**: `packages/backend/src/services/room-manager.ts`

**New Methods**:

```typescript
export class RoomManager {
  private readonly OWNER_GRACE_PERIOD_MS = 5 * 60 * 1000; // 5 minutes
  private graceTimers: Map<string, NodeJS.Timeout> = new Map();

  /**
   * Join room with ownership logic
   * Returns: { success, isOwner, ownerId, peers, reason? }
   */
  joinRoom(roomId: string, peerId: string, ws: ExtendedWebSocket): JoinRoomResult {
    let room = this.getRoom(roomId);

    // Create room if doesn't exist
    if (!room) {
      room = this.createRoomWithOwner(roomId, peerId);
      this.addPeerToRoom(roomId, peerId, ws);
      return {
        success: true,
        isOwner: true,
        ownerId: peerId,
        peers: [peerId],
      };
    }

    // Check if kicked
    if (room.kickedPeers.has(peerId)) {
      return {
        success: false,
        reason: 'kicked',
        kickInfo: room.kickedPeers.get(peerId),
      };
    }

    // Check if room is locked
    const wasPreviouslyInRoom = room.peerHistory.has(peerId);
    if (room.locked && !wasPreviouslyInRoom) {
      return {
        success: false,
        reason: 'room_locked',
      };
    }

    // Check if returning owner (within grace period)
    const isReturningOwner = room.ownerId === peerId && !room.peers.has(peerId);
    if (isReturningOwner) {
      room.ownerLastSeen = Date.now();
      this.cancelGraceTimer(roomId);
    }

    // Add peer
    this.addPeerToRoom(roomId, peerId, ws);
    room.peerHistory.add(peerId);

    return {
      success: true,
      isOwner: room.ownerId === peerId,
      ownerId: room.ownerId,
      peers: Array.from(room.peers.keys()),
    };
  }

  /**
   * Create room with owner
   */
  private createRoomWithOwner(roomId: string, ownerId: string): Room {
    if (!isValidRoomId(roomId)) {
      throw new Error('Invalid room ID');
    }

    const room: Room = {
      id: roomId,
      peers: new Map(),
      createdAt: Date.now(),
      ownerId,
      ownerLastSeen: Date.now(),
      peerHistory: new Set(),
      locked: false,
      kickedPeers: new Map(),
    };

    this.rooms.set(roomId, room);
    return room;
  }

  /**
   * Kick peer from room (owner only)
   */
  kickPeer(
    roomId: string,
    kickerPeerId: string,
    targetPeerId: string,
    reason: KickReason
  ): KickResult {
    const room = this.getRoom(roomId);
    if (!room) {
      return { success: false, error: 'Room not found' };
    }

    // Validate kicker is owner
    if (room.ownerId !== kickerPeerId) {
      return { success: false, error: 'Only owner can kick' };
    }

    // Cannot kick yourself
    if (kickerPeerId === targetPeerId) {
      return { success: false, error: 'Cannot kick yourself' };
    }

    // Cannot kick if target not in room
    if (!room.peers.has(targetPeerId)) {
      return { success: false, error: 'Peer not in room' };
    }

    // Add to kicked list
    const kickInfo: KickInfo = {
      peerId: targetPeerId,
      kickedBy: kickerPeerId,
      reason,
      timestamp: Date.now(),
    };
    room.kickedPeers.set(targetPeerId, kickInfo);

    // Remove from room
    this.removePeerFromRoom(roomId, targetPeerId);

    return { success: true, kickInfo };
  }

  /**
   * Unban kicked peer (owner only)
   */
  unbanPeer(roomId: string, ownerId: string, targetPeerId: string): boolean {
    const room = this.getRoom(roomId);
    if (!room) return false;

    // Only owner can unban
    if (room.ownerId !== ownerId) return false;

    return room.kickedPeers.delete(targetPeerId);
  }

  /**
   * Lock/unlock room (owner only)
   */
  lockRoom(roomId: string, ownerId: string, locked: boolean): boolean {
    const room = this.getRoom(roomId);
    if (!room) return false;

    // Only owner can lock
    if (room.ownerId !== ownerId) return false;

    room.locked = locked;
    return true;
  }

  /**
   * Transfer ownership (current owner only)
   */
  transferOwnership(
    roomId: string,
    currentOwnerId: string,
    newOwnerId: string
  ): boolean {
    const room = this.getRoom(roomId);
    if (!room) return false;

    // Verify current owner
    if (room.ownerId !== currentOwnerId) return false;

    // Verify new owner is in room
    if (!room.peers.has(newOwnerId)) return false;

    room.ownerId = newOwnerId;
    room.ownerLastSeen = Date.now();
    return true;
  }

  /**
   * Get kicked peers list (owner only)
   */
  getKickedPeers(roomId: string, requesterId: string): KickInfo[] | null {
    const room = this.getRoom(roomId);
    if (!room) return null;

    // Only owner can view kicked list
    if (room.ownerId !== requesterId) return null;

    return Array.from(room.kickedPeers.values());
  }

  /**
   * Handle peer disconnect with grace period
   */
  handlePeerDisconnect(roomId: string, peerId: string): void {
    const room = this.getRoom(roomId);
    if (!room) return;

    this.removePeerFromRoom(roomId, peerId);

    // If owner disconnected, start grace period
    if (room.ownerId === peerId) {
      room.ownerLastSeen = Date.now();

      // Set timer to transfer ownership if not reconnected
      const timer = setTimeout(() => {
        this.checkOwnerGracePeriod(roomId);
      }, this.OWNER_GRACE_PERIOD_MS);

      this.graceTimers.set(roomId, timer);
    }
  }

  /**
   * Check if owner grace period expired
   */
  private checkOwnerGracePeriod(roomId: string): void {
    const room = this.getRoom(roomId);
    if (!room) return;

    // If owner still not back, transfer to oldest peer
    if (!room.peers.has(room.ownerId)) {
      const peersArray = Array.from(room.peers.keys());
      if (peersArray.length > 0) {
        const oldestPeer = peersArray[0]; // First in Map is oldest
        room.ownerId = oldestPeer;
        room.ownerLastSeen = Date.now();

        // Notify all peers of ownership change
        this.broadcastToRoom(roomId, {
          type: 'OWNERSHIP_TRANSFERRED',
          oldOwnerId: 'system',
          newOwnerId: oldestPeer,
        });
      }
    }

    this.graceTimers.delete(roomId);
  }

  /**
   * Cancel grace period timer
   */
  private cancelGraceTimer(roomId: string): void {
    const timer = this.graceTimers.get(roomId);
    if (timer) {
      clearTimeout(timer);
      this.graceTimers.delete(roomId);
    }
  }

  /**
   * Broadcast message to all peers in room
   */
  private broadcastToRoom(roomId: string, message: any): void {
    const room = this.getRoom(roomId);
    if (!room) return;

    room.peers.forEach((ws) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify(message));
      }
    });
  }
}

// Type definitions
export interface JoinRoomResult {
  success: boolean;
  isOwner?: boolean;
  ownerId?: string;
  peers?: string[];
  reason?: 'kicked' | 'room_locked';
  kickInfo?: KickInfo;
}

export interface KickResult {
  success: boolean;
  error?: string;
  kickInfo?: KickInfo;
}
```

**Testing** (Day 3):
```typescript
// packages/backend/src/services/room-manager.test.ts
describe('RoomManager - Ownership', () => {
  let roomManager: RoomManager;

  beforeEach(() => {
    roomManager = new RoomManager();
  });

  it('should make first joiner the owner', () => {
    const result = roomManager.joinRoom('room1', 'alice', mockWs);
    expect(result.isOwner).toBe(true);
    expect(result.ownerId).toBe('alice');
  });

  it('should not make second joiner the owner', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    const result = roomManager.joinRoom('room1', 'bob', mockWs2);
    expect(result.isOwner).toBe(false);
    expect(result.ownerId).toBe('alice');
  });

  it('should allow owner to kick peer', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);

    const result = roomManager.kickPeer('room1', 'alice', 'bob', KickReason.DISRUPTIVE);
    expect(result.success).toBe(true);

    const room = roomManager.getRoom('room1');
    expect(room?.peers.has('bob')).toBe(false);
    expect(room?.kickedPeers.has('bob')).toBe(true);
  });

  it('should prevent non-owner from kicking', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);

    const result = roomManager.kickPeer('room1', 'bob', 'alice', KickReason.SPAM);
    expect(result.success).toBe(false);
    expect(result.error).toBe('Only owner can kick');
  });

  it('should reject kicked peer from rejoining', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);
    roomManager.kickPeer('room1', 'alice', 'bob', KickReason.INAPPROPRIATE);

    const rejoin = roomManager.joinRoom('room1', 'bob', mockWs2);
    expect(rejoin.success).toBe(false);
    expect(rejoin.reason).toBe('kicked');
  });

  it('should allow owner to unban peer', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);
    roomManager.kickPeer('room1', 'alice', 'bob', KickReason.SPAM);

    const unbanned = roomManager.unbanPeer('room1', 'alice', 'bob');
    expect(unbanned).toBe(true);

    const rejoin = roomManager.joinRoom('room1', 'bob', mockWs2);
    expect(rejoin.success).toBe(true);
  });

  it('should lock room and reject new joiners', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.lockRoom('room1', 'alice', true);

    const result = roomManager.joinRoom('room1', 'bob', mockWs2);
    expect(result.success).toBe(false);
    expect(result.reason).toBe('room_locked');
  });

  it('should allow previous peers to rejoin locked room', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);

    // Bob disconnects
    roomManager.handlePeerDisconnect('room1', 'bob');

    // Alice locks room
    roomManager.lockRoom('room1', 'alice', true);

    // Bob should still be able to rejoin (was in peerHistory)
    const rejoin = roomManager.joinRoom('room1', 'bob', mockWs2);
    expect(rejoin.success).toBe(true);
  });

  it('should restore ownership on reconnect within grace period', (done) => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.handlePeerDisconnect('room1', 'alice');

    // Rejoin within 5 minutes
    setTimeout(() => {
      const result = roomManager.joinRoom('room1', 'alice', mockWs);
      expect(result.isOwner).toBe(true);
      done();
    }, 1000);
  });

  it('should transfer ownership if grace period expires', (done) => {
    jest.useFakeTimers();

    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);
    roomManager.handlePeerDisconnect('room1', 'alice');

    // Fast-forward 5 minutes
    jest.advanceTimersByTime(5 * 60 * 1000);

    const room = roomManager.getRoom('room1');
    expect(room?.ownerId).toBe('bob');

    jest.useRealTimers();
    done();
  });

  it('should transfer ownership manually', () => {
    roomManager.joinRoom('room1', 'alice', mockWs);
    roomManager.joinRoom('room1', 'bob', mockWs2);

    const transferred = roomManager.transferOwnership('room1', 'alice', 'bob');
    expect(transferred).toBe(true);

    const room = roomManager.getRoom('room1');
    expect(room?.ownerId).toBe('bob');
  });
});
```

#### Phase 1.3: Signaling Protocol Updates (Day 4)

**File**: `packages/shared/src/types/signaling.ts`

**New Message Types**:
```typescript
export enum KickReason {
  DISRUPTIVE = 'Disruptive behavior',
  INAPPROPRIATE = 'Inappropriate content',
  SPAM = 'Spam',
  OTHER = 'Other',
}

export interface KickInfo {
  peerId: string;
  kickedBy: string;
  reason: KickReason;
  timestamp: number;
}

// Extend SignalingMessage union type
export type SignalingMessage =
  | JoinRoomMessage
  | OfferMessage
  | AnswerMessage
  | IceCandidateMessage
  | LeaveRoomMessage
  // NEW MESSAGES
  | KickPeerMessage
  | UnbanPeerMessage
  | LockRoomMessage
  | TransferOwnershipMessage
  | GetKickedPeersMessage;

export interface KickPeerMessage {
  type: 'KICK_PEER';
  targetPeerId: string;
  reason: KickReason;
}

export interface UnbanPeerMessage {
  type: 'UNBAN_PEER';
  targetPeerId: string;
}

export interface LockRoomMessage {
  type: 'LOCK_ROOM';
  locked: boolean;
}

export interface TransferOwnershipMessage {
  type: 'TRANSFER_OWNERSHIP';
  newOwnerId: string;
}

export interface GetKickedPeersMessage {
  type: 'GET_KICKED_PEERS';
}

// Server → Client messages
export type ServerMessage =
  | JoinSuccessMessage
  | JoinRejectedMessage
  | PeerJoinedMessage
  | PeerLeftMessage
  | OfferMessage
  | AnswerMessage
  | IceCandidateMessage
  // NEW MESSAGES
  | YouWereKickedMessage
  | PeerUnbannedMessage
  | RoomLockedMessage
  | OwnershipTransferredMessage
  | KickedPeersListMessage;

export interface JoinSuccessMessage {
  type: 'JOIN_SUCCESS';
  roomId: string;
  peerId: string;
  peers: string[];
  isOwner: boolean;
  ownerId: string;
}

export interface JoinRejectedMessage {
  type: 'JOIN_REJECTED';
  reason: 'kicked' | 'room_locked';
  kickInfo?: KickInfo;
}

export interface PeerLeftMessage {
  type: 'PEER_LEFT';
  peerId: string;
  // Note: Kicked and normal leave use same message (privacy)
}

export interface YouWereKickedMessage {
  type: 'YOU_WERE_KICKED';
  reason: KickReason;
  kickedBy: string;
}

export interface PeerUnbannedMessage {
  type: 'PEER_UNBANNED';
  peerId: string;
}

export interface RoomLockedMessage {
  type: 'ROOM_LOCKED';
  locked: boolean;
}

export interface OwnershipTransferredMessage {
  type: 'OWNERSHIP_TRANSFERRED';
  oldOwnerId: string;
  newOwnerId: string;
}

export interface KickedPeersListMessage {
  type: 'KICKED_PEERS_LIST';
  kickedPeers: KickInfo[];
}
```

**File**: `packages/backend/src/services/signaling-service.ts`

**Update Message Handlers**:
```typescript
export class SignalingService {
  // ... existing code ...

  handleMessage(ws: ExtendedWebSocket, message: SignalingMessage): void {
    switch (message.type) {
      case 'JOIN_ROOM':
        this.handleJoinRoom(ws, message);
        break;

      // NEW HANDLERS
      case 'KICK_PEER':
        this.handleKickPeer(ws, message);
        break;

      case 'UNBAN_PEER':
        this.handleUnbanPeer(ws, message);
        break;

      case 'LOCK_ROOM':
        this.handleLockRoom(ws, message);
        break;

      case 'TRANSFER_OWNERSHIP':
        this.handleTransferOwnership(ws, message);
        break;

      case 'GET_KICKED_PEERS':
        this.handleGetKickedPeers(ws, message);
        break;

      // ... existing handlers ...
    }
  }

  private handleJoinRoom(ws: ExtendedWebSocket, message: JoinRoomMessage): void {
    const { roomId, peerId } = message;

    const result = this.roomManager.joinRoom(roomId, peerId, ws);

    if (!result.success) {
      ws.send(JSON.stringify({
        type: 'JOIN_REJECTED',
        reason: result.reason,
        kickInfo: result.kickInfo,
      } as JoinRejectedMessage));
      return;
    }

    // Send success to joiner
    ws.send(JSON.stringify({
      type: 'JOIN_SUCCESS',
      roomId,
      peerId,
      peers: result.peers,
      isOwner: result.isOwner,
      ownerId: result.ownerId,
    } as JoinSuccessMessage));

    // Notify others
    this.roomManager.getOtherPeersInRoom(roomId, peerId).forEach((peer) => {
      peer.send(JSON.stringify({
        type: 'PEER_JOINED',
        peerId,
      } as PeerJoinedMessage));
    });
  }

  private handleKickPeer(ws: ExtendedWebSocket, message: KickPeerMessage): void {
    const { targetPeerId, reason } = message;
    const { roomId, peerId: kickerPeerId } = ws;

    if (!roomId || !kickerPeerId) return;

    const result = this.roomManager.kickPeer(roomId, kickerPeerId, targetPeerId, reason);

    if (!result.success) {
      ws.send(JSON.stringify({
        type: 'ERROR',
        message: result.error,
      }));
      return;
    }

    // Notify kicked peer
    const kickedPeer = this.roomManager.getPeerInRoom(roomId, targetPeerId);
    if (kickedPeer) {
      kickedPeer.send(JSON.stringify({
        type: 'YOU_WERE_KICKED',
        reason,
        kickedBy: kickerPeerId,
      } as YouWereKickedMessage));

      // Close connection
      kickedPeer.close();
    }

    // Notify others (privacy: just say peer left)
    this.roomManager.getOtherPeersInRoom(roomId, targetPeerId).forEach((peer) => {
      peer.send(JSON.stringify({
        type: 'PEER_LEFT',
        peerId: targetPeerId,
      } as PeerLeftMessage));
    });
  }

  private handleUnbanPeer(ws: ExtendedWebSocket, message: UnbanPeerMessage): void {
    const { targetPeerId } = message;
    const { roomId, peerId: ownerId } = ws;

    if (!roomId || !ownerId) return;

    const success = this.roomManager.unbanPeer(roomId, ownerId, targetPeerId);

    if (success) {
      // Notify owner
      ws.send(JSON.stringify({
        type: 'PEER_UNBANNED',
        peerId: targetPeerId,
      } as PeerUnbannedMessage));
    }
  }

  private handleLockRoom(ws: ExtendedWebSocket, message: LockRoomMessage): void {
    const { locked } = message;
    const { roomId, peerId: ownerId } = ws;

    if (!roomId || !ownerId) return;

    const success = this.roomManager.lockRoom(roomId, ownerId, locked);

    if (success) {
      // Notify all peers
      const room = this.roomManager.getRoom(roomId);
      room?.peers.forEach((peer) => {
        peer.send(JSON.stringify({
          type: 'ROOM_LOCKED',
          locked,
        } as RoomLockedMessage));
      });
    }
  }

  private handleTransferOwnership(
    ws: ExtendedWebSocket,
    message: TransferOwnershipMessage
  ): void {
    const { newOwnerId } = message;
    const { roomId, peerId: currentOwnerId } = ws;

    if (!roomId || !currentOwnerId) return;

    const success = this.roomManager.transferOwnership(
      roomId,
      currentOwnerId,
      newOwnerId
    );

    if (success) {
      // Notify all peers
      const room = this.roomManager.getRoom(roomId);
      room?.peers.forEach((peer) => {
        peer.send(JSON.stringify({
          type: 'OWNERSHIP_TRANSFERRED',
          oldOwnerId: currentOwnerId,
          newOwnerId,
        } as OwnershipTransferredMessage));
      });
    }
  }

  private handleGetKickedPeers(ws: ExtendedWebSocket, message: GetKickedPeersMessage): void {
    const { roomId, peerId } = ws;

    if (!roomId || !peerId) return;

    const kickedPeers = this.roomManager.getKickedPeers(roomId, peerId);

    if (kickedPeers) {
      ws.send(JSON.stringify({
        type: 'KICKED_PEERS_LIST',
        kickedPeers,
      } as KickedPeersListMessage));
    }
  }
}
```

---

### Week 2: Frontend UI + Integration

**Goals**:
- RoomSettings component
- Kick confirmation dialogs
- Banned peers UI
- Integration with WebRTC context
- E2E testing

#### Phase 2.1: WebRTC Context Updates (Day 5)

**File**: `packages/frontend/src/contexts/WebRTCContext.tsx`

**Add Ownership State**:
```typescript
interface WebRTCContextValue {
  // ... existing fields ...

  // NEW FIELDS
  isOwner: boolean;
  ownerId: string | null;
  roomLocked: boolean;
  kickedPeers: KickInfo[];

  // NEW METHODS
  kickPeer: (peerId: string, reason: KickReason) => void;
  unbanPeer: (peerId: string) => void;
  lockRoom: (locked: boolean) => void;
  transferOwnership: (newOwnerId: string) => void;
  fetchKickedPeers: () => void;
}

export function WebRTCProvider({ children }: { children: React.ReactNode }) {
  const [isOwner, setIsOwner] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [roomLocked, setRoomLocked] = useState(false);
  const [kickedPeers, setKickedPeers] = useState<KickInfo[]>([]);

  // Handle JOIN_SUCCESS with ownership info
  useEffect(() => {
    if (!signalingSocket) return;

    const handleMessage = (event: MessageEvent) => {
      const message = JSON.parse(event.data);

      switch (message.type) {
        case 'JOIN_SUCCESS':
          setIsOwner(message.isOwner);
          setOwnerId(message.ownerId);
          if (message.isOwner) {
            // Fetch kicked peers list
            fetchKickedPeers();
          }
          break;

        case 'YOU_WERE_KICKED':
          // Show modal and disconnect
          showKickedModal(message.reason, message.kickedBy);
          break;

        case 'OWNERSHIP_TRANSFERRED':
          setOwnerId(message.newOwnerId);
          setIsOwner(localPeerId === message.newOwnerId);
          break;

        case 'ROOM_LOCKED':
          setRoomLocked(message.locked);
          break;

        case 'KICKED_PEERS_LIST':
          setKickedPeers(message.kickedPeers);
          break;

        case 'PEER_UNBANNED':
          setKickedPeers(prev => prev.filter(k => k.peerId !== message.peerId));
          break;
      }
    };

    signalingSocket.addEventListener('message', handleMessage);
    return () => signalingSocket.removeEventListener('message', handleMessage);
  }, [signalingSocket]);

  const kickPeer = (peerId: string, reason: KickReason) => {
    if (!isOwner || !signalingSocket) return;

    signalingSocket.send(JSON.stringify({
      type: 'KICK_PEER',
      targetPeerId: peerId,
      reason,
    } as KickPeerMessage));
  };

  const unbanPeer = (peerId: string) => {
    if (!isOwner || !signalingSocket) return;

    signalingSocket.send(JSON.stringify({
      type: 'UNBAN_PEER',
      targetPeerId: peerId,
    } as UnbanPeerMessage));
  };

  const lockRoom = (locked: boolean) => {
    if (!isOwner || !signalingSocket) return;

    signalingSocket.send(JSON.stringify({
      type: 'LOCK_ROOM',
      locked,
    } as LockRoomMessage));
  };

  const transferOwnership = (newOwnerId: string) => {
    if (!isOwner || !signalingSocket) return;

    signalingSocket.send(JSON.stringify({
      type: 'TRANSFER_OWNERSHIP',
      newOwnerId,
    } as TransferOwnershipMessage));
  };

  const fetchKickedPeers = () => {
    if (!isOwner || !signalingSocket) return;

    signalingSocket.send(JSON.stringify({
      type: 'GET_KICKED_PEERS',
    } as GetKickedPeersMessage));
  };

  return (
    <WebRTCContext.Provider
      value={{
        // ... existing values ...
        isOwner,
        ownerId,
        roomLocked,
        kickedPeers,
        kickPeer,
        unbanPeer,
        lockRoom,
        transferOwnership,
        fetchKickedPeers,
      }}
    >
      {children}
    </WebRTCContext.Provider>
  );
}
```

#### Phase 2.2: RoomSettings Component (Days 6-7)

**File**: `packages/frontend/src/components/RoomSettings.tsx`

```typescript
import { useState } from 'react';
import { useWebRTC } from '../contexts/WebRTCContext';
import { KickReason } from '@whiteboard/shared';
import './RoomSettings.css';

export function RoomSettings() {
  const {
    isOwner,
    ownerId,
    peers,
    localPeerId,
    roomLocked,
    kickedPeers,
    kickPeer,
    unbanPeer,
    lockRoom,
    transferOwnership,
  } = useWebRTC();

  const [showKickDialog, setShowKickDialog] = useState<{
    peerId: string;
    name: string;
  } | null>(null);
  const [selectedReason, setSelectedReason] = useState<KickReason>(
    KickReason.DISRUPTIVE
  );
  const [transferTarget, setTransferTarget] = useState<string>('');
  const [kickCount, setKickCount] = useState(0);
  const [kickTimestamps, setKickTimestamps] = useState<number[]>([]);

  if (!isOwner) return null;

  const handleKickClick = (peerId: string, name: string) => {
    setShowKickDialog({ peerId, name });
    setSelectedReason(KickReason.DISRUPTIVE);
  };

  const confirmKick = () => {
    if (!showKickDialog) return;

    // Check for rapid kicking (3+ in 30 seconds)
    const now = Date.now();
    const recentKicks = kickTimestamps.filter((ts) => now - ts < 30000);

    if (recentKicks.length >= 2) {
      // Show warning
      const confirmed = window.confirm(
        `You've removed ${recentKicks.length + 1} people in 30 seconds. Continue?`
      );
      if (!confirmed) {
        setShowKickDialog(null);
        return;
      }
    }

    kickPeer(showKickDialog.peerId, selectedReason);
    setKickTimestamps([...kickTimestamps, now]);
    setKickCount(kickCount + 1);
    setShowKickDialog(null);
  };

  const handleUnban = (peerId: string) => {
    unbanPeer(peerId);
  };

  const handleLockToggle = () => {
    lockRoom(!roomLocked);
  };

  const handleTransfer = () => {
    if (!transferTarget) return;

    const confirmed = window.confirm(
      `Transfer ownership to ${transferTarget.slice(0, 6)}?`
    );
    if (confirmed) {
      transferOwnership(transferTarget);
    }
  };

  return (
    <div className="room-settings">
      <h3>Room Settings</h3>

      {/* Peers Section */}
      <div className="peers-section">
        <h4>Peers ({peers.length})</h4>
        <div className="peer-list">
          {peers.map((peer) => (
            <div key={peer.id} className="peer-item">
              <span className="peer-name">
                {peer.id === localPeerId && '👑 '}
                {peer.id === localPeerId
                  ? 'You (Owner)'
                  : peer.name || peer.id.slice(0, 6)}
              </span>
              {peer.id !== localPeerId && (
                <button
                  onClick={() => handleKickClick(peer.id, peer.name || peer.id)}
                  className="kick-btn"
                  aria-label={`Remove ${peer.name || peer.id}`}
                >
                  Kick ❌
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Banned Peers Section */}
      {kickedPeers.length > 0 && (
        <div className="banned-section">
          <h4>Banned Peers ({kickedPeers.length})</h4>
          <div className="banned-list">
            {kickedPeers.map((kickInfo) => (
              <div key={kickInfo.peerId} className="banned-item">
                <span className="banned-name">
                  👤 {kickInfo.peerId.slice(0, 6)}
                  <span className="kick-reason">({kickInfo.reason})</span>
                </span>
                <button
                  onClick={() => handleUnban(kickInfo.peerId)}
                  className="unban-btn"
                  aria-label={`Allow ${kickInfo.peerId} to rejoin`}
                >
                  Allow Rejoin ✓
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Room Lock Toggle */}
      <div className="lock-section">
        <button
          onClick={handleLockToggle}
          className={`lock-btn ${roomLocked ? 'locked' : ''}`}
        >
          {roomLocked ? '🔒 Unlock Room' : '🔓 Lock Room'}
        </button>
      </div>

      {/* Ownership Transfer */}
      <div className="transfer-section">
        <h4>Transfer Ownership</h4>
        <div className="transfer-controls">
          <select
            value={transferTarget}
            onChange={(e) => setTransferTarget(e.target.value)}
            className="transfer-select"
          >
            <option value="">Select peer...</option>
            {peers
              .filter((p) => p.id !== localPeerId)
              .map((peer) => (
                <option key={peer.id} value={peer.id}>
                  {peer.name || peer.id.slice(0, 6)}
                </option>
              ))}
          </select>
          <button
            onClick={handleTransfer}
            disabled={!transferTarget}
            className="transfer-btn"
          >
            Transfer →
          </button>
        </div>
      </div>

      {/* Kick Confirmation Dialog */}
      {showKickDialog && (
        <div className="modal-overlay" onClick={() => setShowKickDialog(null)}>
          <div className="kick-dialog" onClick={(e) => e.stopPropagation()}>
            <h3>Remove {showKickDialog.name}?</h3>

            <div className="reason-selector">
              <label htmlFor="kick-reason">Reason:</label>
              <select
                id="kick-reason"
                value={selectedReason}
                onChange={(e) => setSelectedReason(e.target.value as KickReason)}
              >
                <option value={KickReason.DISRUPTIVE}>
                  {KickReason.DISRUPTIVE}
                </option>
                <option value={KickReason.INAPPROPRIATE}>
                  {KickReason.INAPPROPRIATE}
                </option>
                <option value={KickReason.SPAM}>{KickReason.SPAM}</option>
                <option value={KickReason.OTHER}>{KickReason.OTHER}</option>
              </select>
            </div>

            <div className="dialog-actions">
              <button onClick={() => setShowKickDialog(null)} className="cancel-btn">
                Cancel
              </button>
              <button onClick={confirmKick} className="confirm-kick-btn">
                Kick
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

**File**: `packages/frontend/src/components/RoomSettings.css`

```css
.room-settings {
  background: var(--surface);
  border-radius: 8px;
  padding: 1.5rem;
  max-width: 400px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.room-settings h3 {
  margin: 0 0 1rem;
  font-size: 1.25rem;
  color: var(--text-primary);
}

.room-settings h4 {
  margin: 0.5rem 0;
  font-size: 0.875rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-tertiary);
}

/* Peers Section */
.peers-section {
  margin-bottom: 1.5rem;
}

.peer-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.peer-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem;
  background: var(--background);
  border-radius: 4px;
}

.peer-name {
  font-size: 0.875rem;
  color: var(--text-primary);
}

.kick-btn {
  padding: 0.25rem 0.75rem;
  background: var(--danger);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.75rem;
  transition: background 0.2s;
}

.kick-btn:hover {
  background: var(--danger-dark);
}

/* Banned Peers */
.banned-section {
  margin-bottom: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-color);
}

.banned-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.banned-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem;
  background: var(--background);
  border-radius: 4px;
  border-left: 3px solid var(--danger);
}

.kick-reason {
  font-size: 0.75rem;
  color: var(--text-tertiary);
  margin-left: 0.5rem;
}

.unban-btn {
  padding: 0.25rem 0.75rem;
  background: var(--success);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.75rem;
}

.unban-btn:hover {
  background: var(--success-dark);
}

/* Room Lock */
.lock-section {
  margin-bottom: 1.5rem;
}

.lock-btn {
  width: 100%;
  padding: 0.75rem;
  background: var(--primary);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
  transition: background 0.2s;
}

.lock-btn.locked {
  background: var(--danger);
}

.lock-btn:hover {
  opacity: 0.9;
}

/* Ownership Transfer */
.transfer-section {
  padding-top: 1rem;
  border-top: 1px solid var(--border-color);
}

.transfer-controls {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.transfer-select {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--background);
  color: var(--text-primary);
  font-size: 0.875rem;
}

.transfer-btn {
  padding: 0.5rem 1rem;
  background: var(--primary);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
}

.transfer-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Kick Dialog */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.kick-dialog {
  background: var(--surface);
  border-radius: 8px;
  padding: 1.5rem;
  max-width: 400px;
  width: 90%;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}

.kick-dialog h3 {
  margin: 0 0 1rem;
  font-size: 1.125rem;
  color: var(--text-primary);
}

.reason-selector {
  margin-bottom: 1.5rem;
}

.reason-selector label {
  display: block;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  color: var(--text-secondary);
}

.reason-selector select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--background);
  color: var(--text-primary);
  font-size: 0.875rem;
}

.dialog-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}

.cancel-btn {
  padding: 0.5rem 1rem;
  background: var(--background);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
}

.confirm-kick-btn {
  padding: 0.5rem 1rem;
  background: var(--danger);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
}

.confirm-kick-btn:hover {
  background: var(--danger-dark);
}
```

#### Phase 2.3: Kicked Peer Notification (Day 8)

**File**: `packages/frontend/src/components/KickedNotification.tsx`

```typescript
import './KickedNotification.css';
import { KickReason } from '@whiteboard/shared';

interface KickedNotificationProps {
  reason: KickReason;
  kickedBy: string;
  onClose: () => void;
}

export function KickedNotification({
  reason,
  kickedBy,
  onClose,
}: KickedNotificationProps) {
  return (
    <div className="kicked-overlay">
      <div className="kicked-modal">
        <h2>You Were Removed from the Room</h2>
        <p className="kicked-message">
          The room owner removed you from this session.
        </p>
        <div className="kicked-reason">
          <strong>Reason:</strong> {reason}
        </div>
        <p className="kicked-note">
          Your drawings will remain on the whiteboard.
        </p>
        <button onClick={onClose} className="kicked-close-btn">
          OK - Close Tab
        </button>
      </div>
    </div>
  );
}
```

#### Phase 2.4: Integration & Testing (Days 9-10)

**E2E Tests** (`packages/frontend/src/e2e/room-ownership.spec.ts`):

```typescript
import { test, expect } from '@playwright/test';

test.describe('Room Ownership', () => {
  test('first peer becomes owner', async ({ page }) => {
    await page.goto('http://localhost:5173?room=test-room');

    // Wait for join
    await expect(page.locator('[data-testid="peer-count"]')).toContainText('1');

    // Open room settings (should be visible)
    await page.locator('[data-testid="room-settings-btn"]').click();
    await expect(page.locator('.room-settings')).toBeVisible();
    await expect(page.locator('.peer-name')).toContainText('👑 You (Owner)');
  });

  test('second peer is not owner', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    await page1.goto('http://localhost:5173?room=test-room');
    const roomUrl = page1.url();

    await page2.goto(roomUrl);

    // Page2 should not see room settings button
    await expect(page2.locator('[data-testid="room-settings-btn"]')).not.toBeVisible();
  });

  test('owner can kick peer', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    await page1.goto('http://localhost:5173?room=test-room');
    await page2.goto(page1.url());

    // Wait for both to join
    await expect(page1.locator('[data-testid="peer-count"]')).toContainText('2');

    // Owner opens settings and kicks peer2
    await page1.locator('[data-testid="room-settings-btn"]').click();
    await page1.locator('.kick-btn').first().click();

    // Select reason and confirm
    await page1.selectOption('#kick-reason', 'Disruptive behavior');
    await page1.locator('.confirm-kick-btn').click();

    // Page2 should see kicked notification
    await expect(page2.locator('.kicked-modal')).toBeVisible();
    await expect(page2.locator('.kicked-reason')).toContainText(
      'Disruptive behavior'
    );
  });

  test('kicked peer cannot rejoin', async ({ browser }) => {
    // ... kick flow ...

    // Try to rejoin
    await page2.reload();

    // Should see rejection message
    await expect(page2.locator('.join-rejected')).toBeVisible();
    await expect(page2.locator('.join-rejected')).toContainText(
      'You were removed from this room'
    );
  });

  test('owner can unban peer', async ({ browser }) => {
    // ... kick flow ...

    // Owner unbans
    await page1.locator('[data-testid="room-settings-btn"]').click();
    await page1.locator('.unban-btn').click();

    // Page2 reloads and should be able to join
    await page2.reload();
    await expect(page2.locator('[data-testid="peer-count"]')).toContainText('2');
  });

  test('room lock prevents new joiners', async ({ browser }) => {
    const page1 = await browser.newPage();
    await page1.goto('http://localhost:5173?room=test-room');

    // Lock room
    await page1.locator('[data-testid="room-settings-btn"]').click();
    await page1.locator('.lock-btn').click();

    // New peer tries to join
    const page2 = await browser.newPage();
    await page2.goto(page1.url());

    // Should see locked message
    await expect(page2.locator('.room-locked-message')).toBeVisible();
  });
});
```

---

## Dependencies

**Backend**:
- No new dependencies

**Frontend**:
- No new dependencies (using existing React, TypeScript)

**Shared**:
- No new dependencies

---

## Testing Strategy

### Unit Tests (85% coverage target)
- RoomManager methods (15+ tests)
- SignalingService handlers (8+ tests)
- WebRTCContext hooks (6+ tests)

### Integration Tests
- Full kick flow (owner → server → kicked peer)
- Room lock enforcement
- Ownership transfer
- Grace period timers

### E2E Tests (Playwright)
- 6+ scenarios covering all user stories
- Multi-browser testing (Chrome, Firefox)

### Manual Testing Checklist
- [ ] Create room, verify owner status
- [ ] Second peer joins, verify non-owner
- [ ] Kick peer with each reason
- [ ] Kicked peer sees correct notification
- [ ] Kicked peer cannot rejoin
- [ ] Unban peer, verify can rejoin
- [ ] Lock room, new peer rejected
- [ ] Previous peer can rejoin locked room
- [ ] Transfer ownership manually
- [ ] Owner disconnects, reconnects within 5min
- [ ] Owner disconnects >5min, ownership transfers

---

## Rollout Plan

### Development Phase
1. Week 1: Backend implementation + tests
2. Week 2: Frontend UI + E2E tests
3. Code review + refinement

### Staging Phase
1. Deploy to staging environment
2. Manual QA testing
3. Performance testing (100+ peers)

### Production Phase
1. Feature flag: `ENABLE_ROOM_OWNERSHIP=true`
2. Gradual rollout (10% → 50% → 100%)
3. Monitor error rates and latency
4. Collect user feedback

---

## Success Criteria

- ✅ All unit tests passing (>85% coverage)
- ✅ All E2E tests passing
- ✅ No performance regression (<100ms latency)
- ✅ Zero security vulnerabilities found
- ✅ Lighthouse accessibility score >90
- ✅ User acceptance testing successful

---

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Grace period timer leaks | Medium | High | Implement cleanup on server shutdown |
| Race condition on ownership transfer | Low | Medium | Use atomic operations, test thoroughly |
| Kicked peer UI not shown | Low | High | Add E2E test, fallback to alert() |
| Large kicked peers list performance | Low | Medium | Paginate if >50 banned peers |

---

## Open Questions Before Implementation

None - all clarified via `/speckit.clarify`

---

**Estimated Timeline**: 2 weeks (10 working days)
**Risk Level**: Medium (new signaling messages, timing-sensitive grace period)
**Dependencies**: Current signaling system must be stable

---

**Last Updated**: 2024-12-13
**Status**: Ready for /speckit.tasks
