# Spec 04: Room Ownership with Kick Functionality

**Version**: 1.0
**Status**: 🔴 Not Implemented
**Priority**: P0 (CRITICAL - Security & Moderation)
**Created**: 2024-12-13
**Target**: Phase 4

---

## Overview

Implement room ownership and moderation capabilities, allowing the first person who joins a room to become the owner with special privileges including the ability to kick disruptive peers, lock the room, and transfer ownership.

This feature addresses a critical security gap where currently there's no way to moderate or remove malicious/disruptive peers from a collaborative session.

---

## Problem Statement

### Current Issues

**No Moderation Mechanism**:
- Any peer can join any room via URL
- No way to remove disruptive or malicious peers
- No access control once room is created
- Vulnerable to trolling, spam, and malicious behavior

**Use Case Example**:
```
Scenario: A teacher creates a room for 20 students
Problem: Random person finds the URL and starts drawing inappropriate content
Current State: Teacher has NO way to remove them
Result: Teacher must abandon the room and create a new one
```

---

## Goals

1. **Room Ownership**: First joiner automatically becomes room owner
2. **Kick Functionality**: Owner can remove disruptive peers
3. **Room Lock**: Owner can prevent new peers from joining
4. **Ownership Transfer**: Owner can transfer ownership before leaving
5. **Owner Persistence**: Owner role survives temporary disconnections
6. **Visual Indicators**: Clear UI showing who is the owner

## Non-Goals

- Multiple owners or admin roles (single owner only)
- Password-protected rooms (out of scope)
- Permanent bans (kick is session-only)
- Owner voting or democratic moderation
- Audit logs of kicks (future enhancement)

---

## User Stories

### US-01: Become Room Owner
**As a** user creating a new room
**I want to** automatically become the room owner
**So that** I can moderate the session

**Acceptance Criteria**:
- First person to join a room becomes owner
- Owner status visible in peer list (crown icon 👑)
- Owner status persists across temporary disconnections (5min grace period)
- No manual claim required

### US-02: Kick Disruptive Peer
**As a** room owner
**I want to** remove a disruptive peer from the room
**So that** the session can continue productively

**Acceptance Criteria**:
- Owner sees "Kick" button next to each peer
- Clicking kick immediately disconnects that peer
- Kicked peer sees notification: "You were removed from this room by the owner"
- Kicked peer's drawings remain on canvas (permanent)
- Kicked peer cannot rejoin until room URL parameters change

### US-03: Lock Room
**As a** room owner
**I want to** prevent new people from joining
**So that** only current participants can collaborate

**Acceptance Criteria**:
- Owner has "Lock Room" toggle button
- When locked, new join attempts are rejected
- Locked room shows 🔒 icon in header
- Unlock feature available to owner
- Current peers unaffected by lock

### US-04: Transfer Ownership
**As a** room owner about to leave
**I want to** transfer ownership to another peer
**So that** moderation continues after I leave

**Acceptance Criteria**:
- Owner can select a peer and transfer ownership
- Selected peer becomes new owner immediately
- Previous owner becomes regular peer
- All peers notified of ownership change
- If owner leaves without transfer, ownership goes to next oldest peer (by join time)

### US-05: Reconnection Grace Period
**As a** room owner with unstable connection
**I want to** retain ownership if I briefly disconnect
**So that** I don't lose moderation powers due to network issues

**Acceptance Criteria**:
- Owner has 5-minute grace period after disconnection
- If owner rejoins within 5min, ownership restored
- If grace period expires, ownership transfers to next peer
- Grace period countdown visible to owner

---

## Functional Requirements

### FR-01: Backend Room Management

**Description**: Backend tracks room ownership and enforces moderation actions.

**Data Structure**:
```typescript
interface Room {
  id: string;
  ownerId: string;
  ownerLastSeen: number; // Timestamp for grace period
  peers: Set<string>;
  peerHistory: Set<string>; // All peers who ever joined (for lock logic)
  locked: boolean;
  createdAt: number;
  kickedPeers: Map<string, KickInfo>; // Banned peers with kick details
}

interface KickInfo {
  peerId: string;
  kickedBy: string;
  reason: KickReason;
  timestamp: number;
}

enum KickReason {
  DISRUPTIVE = 'Disruptive behavior',
  INAPPROPRIATE = 'Inappropriate content',
  SPAM = 'Spam',
  OTHER = 'Other',
}
```

**Methods**:
```typescript
class RoomManager {
  joinRoom(roomId: string, peerId: string): JoinRoomResult;
  kickPeer(roomId: string, kickerPeerId: string, targetPeerId: string, reason: KickReason): boolean;
  unbanPeer(roomId: string, ownerId: string, targetPeerId: string): boolean;
  lockRoom(roomId: string, ownerId: string, locked: boolean): boolean;
  transferOwnership(roomId: string, currentOwnerId: string, newOwnerId: string): boolean;
  handleOwnerDisconnect(roomId: string, ownerId: string): void;
  canRejoin(roomId: string, peerId: string): boolean;
  getKickedPeers(roomId: string): KickInfo[];
}
```

**Validation Rules**:
- Only owner can kick
- Cannot kick yourself
- Kicked peers cannot rejoin same room (session-scoped)
- Only owner can lock/unlock
- Only owner can transfer ownership

### FR-02: Signaling Protocol Extensions

**New Message Types**:
```typescript
// Client → Server
type ClientMessage =
  | { type: 'KICK_PEER'; targetPeerId: string; reason: KickReason }
  | { type: 'UNBAN_PEER'; targetPeerId: string }
  | { type: 'LOCK_ROOM'; locked: boolean }
  | { type: 'TRANSFER_OWNERSHIP'; newOwnerId: string }
  | { type: 'GET_KICKED_PEERS' };

// Server → Client
type ServerMessage =
  | { type: 'JOIN_SUCCESS'; isOwner: boolean; ownerId: string; peers: Peer[] }
  | { type: 'JOIN_REJECTED'; reason: 'room_locked' | 'kicked' }
  | { type: 'PEER_LEFT'; peerId: string } // Same for kicked and normal leave
  | { type: 'YOU_WERE_KICKED'; reason: KickReason }
  | { type: 'PEER_UNBANNED'; peerId: string }
  | { type: 'ROOM_LOCKED'; locked: boolean }
  | { type: 'OWNERSHIP_TRANSFERRED'; oldOwnerId: string; newOwnerId: string }
  | { type: 'KICKED_PEERS_LIST'; kickedPeers: KickInfo[] };
```

### FR-03: Frontend Room Settings UI

**Component**: `RoomSettings.tsx`

**Layout**:
```
┌─────────────────────────────────┐
│ Room Settings          [✕ Close]│
├─────────────────────────────────┤
│ Peers (3)                       │
│                                 │
│ 👑 You (Owner)                  │
│                                 │
│ 👤 Alice (abc123)    [Kick ❌] │
│ 👤 Bob (def456)      [Kick ❌] │
│                                 │
├─────────────────────────────────┤
│ [🔓 Lock Room]                  │
│                                 │
│ Transfer Ownership:             │
│ [Select peer ▼] [Transfer]     │
└─────────────────────────────────┘
```

**Interactions**:
- Settings accessible via header button (gear icon ⚙️)
- Only visible to owner
- Kick confirmation dialog: "Kick Alice from the room?"
- Lock toggle with confirmation
- Transfer dropdown shows all current peers

### FR-04: Kick Notification UI

**For Kicked Peer**:
```
┌────────────────────────────────┐
│     You Were Removed           │
├────────────────────────────────┤
│ The room owner removed you     │
│ from this session.             │
│                                │
│ Your drawings will remain on   │
│ the whiteboard.                │
│                                │
│        [OK - Close Tab]        │
└────────────────────────────────┘
```

**For Other Peers**:
- Toast notification: "Alice was removed from the room"
- Peer disappears from peer list
- Video/cursor updates stop

### FR-05: Owner Indicators

**In Peer List**:
- Crown icon 👑 next to owner's name
- Owner always listed first
- Owner highlighted with distinct background color

**In Header**:
- Room info shows owner: "Room abc123 • Owner: You" or "Owner: Alice"
- Lock status: "🔒 Locked" when room is locked

---

## Technical Specifications

### Backend Implementation

**File**: `packages/backend/src/services/room-manager.ts`

**Key Methods**:

```typescript
export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private readonly OWNER_GRACE_PERIOD_MS = 5 * 60 * 1000; // 5 minutes

  joinRoom(roomId: string, peerId: string): JoinRoomResult {
    let room = this.rooms.get(roomId);

    if (!room) {
      // Create new room, joiner becomes owner
      room = {
        id: roomId,
        ownerId: peerId,
        ownerLastSeen: Date.now(),
        peers: new Set([peerId]),
        locked: false,
        createdAt: Date.now(),
        kickedPeers: new Set(),
      };
      this.rooms.set(roomId, room);
      return { success: true, isOwner: true, ownerId: peerId, peers: [peerId] };
    }

    // Check if peer was kicked
    if (room.kickedPeers.has(peerId)) {
      return { success: false, reason: 'kicked' };
    }

    // Check if room is locked
    if (room.locked && !room.peers.has(peerId)) {
      return { success: false, reason: 'room_locked' };
    }

    // Check if returning owner (within grace period)
    const isReturningOwner =
      room.ownerId === peerId &&
      Date.now() - room.ownerLastSeen < this.OWNER_GRACE_PERIOD_MS;

    room.peers.add(peerId);

    if (isReturningOwner) {
      room.ownerLastSeen = Date.now();
    }

    return {
      success: true,
      isOwner: room.ownerId === peerId,
      ownerId: room.ownerId,
      peers: Array.from(room.peers),
    };
  }

  kickPeer(roomId: string, kickerPeerId: string, targetPeerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    // Only owner can kick
    if (room.ownerId !== kickerPeerId) return false;

    // Cannot kick yourself
    if (kickerPeerId === targetPeerId) return false;

    // Remove peer and add to kicked list
    room.peers.delete(targetPeerId);
    room.kickedPeers.add(targetPeerId);

    return true;
  }

  lockRoom(roomId: string, ownerId: string, locked: boolean): boolean {
    const room = this.rooms.get(roomId);
    if (!room || room.ownerId !== ownerId) return false;

    room.locked = locked;
    return true;
  }

  transferOwnership(
    roomId: string,
    currentOwnerId: string,
    newOwnerId: string
  ): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    // Verify current owner
    if (room.ownerId !== currentOwnerId) return false;

    // Verify new owner is in room
    if (!room.peers.has(newOwnerId)) return false;

    room.ownerId = newOwnerId;
    room.ownerLastSeen = Date.now();
    return true;
  }

  handlePeerDisconnect(roomId: string, peerId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.peers.delete(peerId);

    // If owner disconnected, start grace period
    if (room.ownerId === peerId) {
      room.ownerLastSeen = Date.now();

      // Schedule ownership transfer if not reconnected
      setTimeout(() => {
        this.checkOwnerGracePeriod(roomId);
      }, this.OWNER_GRACE_PERIOD_MS);
    }

    // Clean up empty rooms
    if (room.peers.size === 0) {
      this.rooms.delete(roomId);
    }
  }

  private checkOwnerGracePeriod(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    // If owner still not back, transfer to oldest peer
    if (!room.peers.has(room.ownerId)) {
      const oldestPeer = Array.from(room.peers)[0]; // First peer in set
      if (oldestPeer) {
        room.ownerId = oldestPeer;
        room.ownerLastSeen = Date.now();

        // Notify all peers of ownership change
        this.notifyOwnershipChange(roomId, 'system', oldestPeer);
      }
    }
  }
}
```

### Frontend Implementation

**File**: `packages/frontend/src/components/RoomSettings.tsx`

```typescript
export function RoomSettings() {
  const { isOwner, peers, localPeerId, roomId } = useWebRTC();
  const [isLocked, setIsLocked] = useState(false);
  const [showKickConfirm, setShowKickConfirm] = useState<string | null>(null);

  if (!isOwner) return null;

  const handleKick = (peerId: string) => {
    setShowKickConfirm(peerId);
  };

  const confirmKick = (peerId: string) => {
    // Send KICK_PEER message to server
    sendSignalingMessage({ type: 'KICK_PEER', targetPeerId: peerId });
    setShowKickConfirm(null);
  };

  const handleLockToggle = () => {
    const newLocked = !isLocked;
    sendSignalingMessage({ type: 'LOCK_ROOM', locked: newLocked });
    setIsLocked(newLocked);
  };

  return (
    <div className="room-settings">
      <h3>Room Settings</h3>

      <div className="peer-list">
        <h4>Peers ({peers.length})</h4>
        {peers.map((peer) => (
          <div key={peer.id} className="peer-item">
            <span className="peer-name">
              {peer.id === localPeerId ? '👑 You (Owner)' : `👤 ${peer.name || peer.id.slice(0, 6)}`}
            </span>
            {peer.id !== localPeerId && (
              <button
                onClick={() => handleKick(peer.id)}
                className="kick-btn"
                aria-label={`Kick ${peer.name || peer.id}`}
              >
                Kick ❌
              </button>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={handleLockToggle}
        className={`lock-room-btn ${isLocked ? 'locked' : ''}`}
      >
        {isLocked ? '🔒 Unlock Room' : '🔓 Lock Room'}
      </button>

      {showKickConfirm && (
        <ConfirmDialog
          message={`Remove ${showKickConfirm.slice(0, 6)} from the room?`}
          onConfirm={() => confirmKick(showKickConfirm)}
          onCancel={() => setShowKickConfirm(null)}
        />
      )}
    </div>
  );
}
```

---

## UI/UX Requirements

### Visual Design

**Owner Indicator**:
- Crown icon 👑 in gold/yellow color (#FFD700)
- Owner name in bold
- Subtle background highlight

**Kick Button**:
- Red accent color
- Only visible to owner
- Hover state with tooltip

**Lock Status**:
- Padlock icon in header
- Toast notification when room locked
- Attempting to join locked room shows clear error

### Accessibility

- All buttons keyboard-navigable
- ARIA labels: "Remove [peer name] from room"
- Screen reader announces ownership changes
- Focus management in confirmation dialogs

---

## Testing Requirements

### Unit Tests

```typescript
describe('RoomManager', () => {
  it('should make first joiner the owner', () => {
    const result = roomManager.joinRoom('room1', 'alice');
    expect(result.isOwner).toBe(true);
  });

  it('should allow owner to kick peer', () => {
    roomManager.joinRoom('room1', 'alice');
    roomManager.joinRoom('room1', 'bob');

    const kicked = roomManager.kickPeer('room1', 'alice', 'bob');
    expect(kicked).toBe(true);
  });

  it('should prevent non-owner from kicking', () => {
    roomManager.joinRoom('room1', 'alice');
    roomManager.joinRoom('room1', 'bob');

    const kicked = roomManager.kickPeer('room1', 'bob', 'alice');
    expect(kicked).toBe(false);
  });

  it('should reject kicked peer from rejoining', () => {
    roomManager.joinRoom('room1', 'alice');
    roomManager.joinRoom('room1', 'bob');
    roomManager.kickPeer('room1', 'alice', 'bob');

    const rejoin = roomManager.joinRoom('room1', 'bob');
    expect(rejoin.success).toBe(false);
    expect(rejoin.reason).toBe('kicked');
  });

  it('should lock room and reject new joiners', () => {
    roomManager.joinRoom('room1', 'alice');
    roomManager.lockRoom('room1', 'alice', true);

    const result = roomManager.joinRoom('room1', 'bob');
    expect(result.success).toBe(false);
    expect(result.reason).toBe('room_locked');
  });

  it('should transfer ownership', () => {
    roomManager.joinRoom('room1', 'alice');
    roomManager.joinRoom('room1', 'bob');

    const transferred = roomManager.transferOwnership('room1', 'alice', 'bob');
    expect(transferred).toBe(true);

    // Bob should now be able to kick
    const kicked = roomManager.kickPeer('room1', 'bob', 'alice');
    expect(kicked).toBe(true);
  });

  it('should restore owner after disconnect within grace period', () => {
    roomManager.joinRoom('room1', 'alice');
    roomManager.handlePeerDisconnect('room1', 'alice');

    // Rejoin within 5 minutes
    const result = roomManager.joinRoom('room1', 'alice');
    expect(result.isOwner).toBe(true);
  });
});
```

### Integration Tests

- End-to-end kick flow (owner kicks peer, peer receives notification)
- Room lock prevents new joins
- Ownership transfer updates all peers
- Kicked peer UI shows notification

### Manual Testing Checklist

- [ ] Create room, verify owner status
- [ ] Second peer joins, verify non-owner status
- [ ] Owner kicks peer, verify disconnect
- [ ] Kicked peer tries to rejoin, verify rejection
- [ ] Lock room, verify new peers rejected
- [ ] Unlock room, verify new peers can join
- [ ] Transfer ownership, verify new owner has powers
- [ ] Owner disconnects briefly, rejoins, verify ownership restored
- [ ] Owner disconnects >5min, verify ownership transferred

---

## Success Metrics

- ✅ Room ownership assigned correctly (100% of time)
- ✅ Kick functionality works instantly (<1s)
- ✅ Kicked peers cannot rejoin
- ✅ Room lock prevents new joins (100% effective)
- ✅ Ownership transfer works reliably
- ✅ Owner reconnection within grace period successful
- ✅ Zero crashes or edge cases

---

## Security Considerations

**Addressed**:
- Only owner can kick (enforced server-side)
- Kick validation prevents self-kick
- Kicked peer list prevents rejoins

**Future Enhancements**:
- Rate limit kick actions (prevent spam kicking)
- Audit log of moderation actions
- Appeal mechanism for kicks
- Temporary vs permanent kicks

---

## Clarifications (from /speckit.clarify)

### 1. Kicked Peer Drawings
**Decision**: ✅ **A - Preserve all drawings**
- Kicked peers' drawings remain on canvas
- Fair approach: they contributed before removal
- No option to clear their drawings (keeps implementation simple)

### 2. Kick Reason/Message
**Decision**: ✅ **C - Predefined reasons dropdown**
- Owner selects from predefined reasons when kicking
- Reasons: "Disruptive behavior", "Inappropriate content", "Spam", "Other"
- Reason shown to kicked peer in notification
- Helps kicked peer understand why (educational/feedback)

**Updated UI**:
```
┌────────────────────────────┐
│ Remove Alice from room?    │
│                            │
│ Reason:                    │
│ [Disruptive behavior ▼]    │
│                            │
│ [Cancel] [Kick]            │
└────────────────────────────┘
```

### 3. Grace Period Duration
**Decision**: ✅ **A - Fixed 5 minutes**
- Hardcoded 5-minute grace period
- No configuration UI needed
- Reasonable balance: forgiving for network issues, not too long
- Can be made configurable in future version if needed

### 4. Multiple Kicks Scenario
**Decision**: ✅ **C - Confirmation on multiple rapid kicks**
- If owner kicks 3+ peers within 30 seconds, show warning
- Warning: "You've removed 3 people in 30 seconds. Continue removing peers?"
- Prevents accidental spam-kicking
- Allows intentional batch moderation if confirmed

**Implementation**:
```typescript
class KickRateLimiter {
  private kickTimestamps: number[] = [];

  shouldWarn(): boolean {
    const now = Date.now();
    const recentKicks = this.kickTimestamps.filter(ts => now - ts < 30000);
    return recentKicks.length >= 3;
  }
}
```

### 5. Kicked Peer Rejoining
**Decision**: ✅ **D - Owner can manually unban from settings**
- Kicked peers cannot rejoin by default
- Room Settings shows "Banned Peers" section (if any)
- Owner can click "Allow to rejoin" to remove from ban list
- Useful for accidental kicks or reformed behavior

**Updated Room Settings UI**:
```
┌─────────────────────────────┐
│ Room Settings               │
├─────────────────────────────┤
│ Peers (3)                   │
│ 👑 You (Owner)              │
│ 👤 Alice      [Kick ❌]     │
│ 👤 Bob        [Kick ❌]     │
├─────────────────────────────┤
│ Banned Peers (1)            │
│ 👤 Carol   [Allow Rejoin ✓] │
├─────────────────────────────┤
│ [🔓 Lock Room]              │
└─────────────────────────────┘
```

### 6. Room Lock with Disconnected Peers
**Decision**: ✅ **A - Existing peers can rejoin even if locked**
- Lock only affects NEW peers who were never in the room
- Peers who were in room before lock can rejoin (within their own grace period)
- Prevents locking out someone with network issues
- "Lock" means "no new strangers", not "fortress mode"

**Implementation**:
```typescript
joinRoom(roomId, peerId): JoinRoomResult {
  const room = this.rooms.get(roomId);

  // Check if peer was ever in this room
  const wasPreviouslyInRoom = room.peerHistory.has(peerId);

  if (room.locked && !wasPreviouslyInRoom && !room.kickedPeers.has(peerId)) {
    return { success: false, reason: 'room_locked' };
  }
  // ...
}
```

### 7. Ownership Transfer UI
**Decision**: ✅ **A - Dropdown + Transfer button**
- Simple, explicit dropdown to select new owner
- Dedicated "Transfer Ownership" button
- Clear action, hard to trigger accidentally
- Familiar UI pattern

### 8. Kick Notification Detail
**Decision**: ✅ **A - Simple notification (like disconnect)**
- To other peers: "Alice left the room" (same as normal disconnect)
- Privacy-focused: kicked peer not publicly shamed
- Only kicked peer sees: "You were removed by the owner. Reason: [reason]"
- Owner knows they kicked, others see normal departure

**Rationale**:
- Preserves peer dignity
- Prevents drama/questions from other peers
- Kicked peer gets private feedback

### 9. Owner Visual Indicators
**Decision**: ✅ **A - Crown only in Room Settings**
- Crown icon 👑 appears only in Room Settings peer list
- No crown on video thumbnails, cursors, or header
- Keeps UI clean and uncluttered
- Ownership is relevant for moderation, not constant display

### 10. Malicious Owner Protection
**Decision**: ✅ **A - Trust first joiner model, peers can leave**
- No vote-to-kick-owner mechanism
- Philosophy: First person creates the room, it's their session
- Peers unhappy with owner can simply leave and create new room
- Simple model, no complex governance needed
- Aligned with constitution principle: "Simplicity first"

**Escape mechanism**: Peers can copy room link, leave, create new room, invite others

---

## Related Specs

- [05-security-v2.0.md](./05-security-v2.0.md) - Overall security hardening
- [03-realtime-collaboration-v1.0.md](./03-realtime-collaboration-v1.0.md) - WebRTC architecture

---

## Implementation Plan

See: [.speckit/plans/phase4-security-implementation.md](../plans/phase4-security-implementation.md) - Week 2: Room Ownership

---

**Last Updated**: 2024-12-13
**Clarified**: 2024-12-13 (via /speckit.clarify)
**Status**: Ready for planning (/speckit.plan)
**Next Review**: After implementation and user feedback
