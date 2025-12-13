# Plan: Phase 4 - Security Implementation

**Spec Reference**: [05-security-v2.0.md](../specs/05-security-v2.0.md)
**Priority**: P0 (CRITICAL)
**Estimated Effort**: 2-3 weeks
**Dependencies**: Current codebase (v1.0)

---

## Overview

Implement comprehensive security measures to protect the WebRTC Whiteboard from malicious peers, prevent denial-of-service attacks, and ensure safe operation in untrusted environments.

---

## Objectives

1. ✅ **Input Validation**: All peer messages validated before processing
2. ✅ **Rate Limiting**: Prevent spam and resource exhaustion
3. ✅ **Room Ownership**: First joiner becomes owner with moderation powers
4. ✅ **CSP Headers**: Prevent XSS and injection attacks
5. ✅ **HTTPS Enforcement**: Secure production deployment

---

## Architecture Changes

### New Components

```
packages/shared/src/utils/
├── validation.ts          (NEW) - Shape validation logic
└── rate-limiter.ts        (NEW) - Rate limiting class

packages/frontend/src/components/
├── RoomSettings.tsx       (NEW) - Owner controls (kick, lock room)
└── SecurityErrorDialog.tsx (NEW) - Display security errors

packages/backend/src/middleware/
└── security.ts            (NEW) - CSP, HTTPS redirect, HSTS
```

### Modified Components

```
packages/backend/src/services/
└── room-manager.ts        - Add ownerId, kickPeer(), lockRoom()

packages/shared/src/types/
├── signaling.ts           - Add KICK, ROOM_LOCKED messages
└── whiteboard.ts          - No changes (validation uses existing types)

packages/frontend/src/hooks/
└── useMessageRouter.ts    - Add validation and rate limiting
```

---

## Implementation Steps

### Week 1: Input Validation & Rate Limiting

#### Task 1.1: Create Validation Module

**File**: `packages/shared/src/utils/validation.ts`

```typescript
import DOMPurify from 'dompurify';
import { Shape, DrawingTool } from '../types/whiteboard';

const MAX_POINTS = 10000;
const MAX_TEXT_LENGTH = 1000;
const MAX_LINE_WIDTH = 100;

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function validateShape(shape: unknown): Shape {
  // Type guard
  if (typeof shape !== 'object' || shape === null) {
    throw new ValidationError('Shape must be an object');
  }

  const s = shape as any;

  // Validate type
  if (!Object.values(DrawingTool).includes(s.type)) {
    throw new ValidationError(`Invalid shape type: ${s.type}`);
  }

  // Validate points array
  if (!Array.isArray(s.points)) {
    throw new ValidationError('Points must be an array');
  }

  if (s.points.length > MAX_POINTS) {
    throw new ValidationError(
      `Points array too large: ${s.points.length} (max ${MAX_POINTS})`
    );
  }

  if (s.points.length < 2) {
    throw new ValidationError('Points array must have at least 2 elements');
  }

  // Validate style
  if (!s.style || typeof s.style !== 'object') {
    throw new ValidationError('Invalid style object');
  }

  // Validate lineWidth
  if (
    typeof s.style.lineWidth !== 'number' ||
    s.style.lineWidth < 1 ||
    s.style.lineWidth > MAX_LINE_WIDTH
  ) {
    throw new ValidationError(
      `Invalid lineWidth: ${s.style.lineWidth} (must be 1-${MAX_LINE_WIDTH})`
    );
  }

  // Validate color (hex format)
  if (!/^#[0-9A-F]{6}$/i.test(s.style.color)) {
    throw new ValidationError(`Invalid color format: ${s.style.color}`);
  }

  // Validate opacity
  if (
    typeof s.style.opacity !== 'number' ||
    s.style.opacity < 0 ||
    s.style.opacity > 1
  ) {
    throw new ValidationError(`Invalid opacity: ${s.style.opacity}`);
  }

  // Sanitize text content if present
  if (s.type === DrawingTool.TEXT) {
    if (!s.text || typeof s.text !== 'string') {
      throw new ValidationError('Text shapes must have text property');
    }

    if (s.text.length > MAX_TEXT_LENGTH) {
      throw new ValidationError(
        `Text too long: ${s.text.length} (max ${MAX_TEXT_LENGTH})`
      );
    }

    // Sanitize HTML
    s.text = DOMPurify.sanitize(s.text, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
    });
  }

  // Validate peerId
  if (typeof s.peerId !== 'string' || s.peerId.length === 0) {
    throw new ValidationError('Invalid peerId');
  }

  // Validate timestamp
  if (typeof s.timestamp !== 'number' || s.timestamp <= 0) {
    throw new ValidationError('Invalid timestamp');
  }

  return s as Shape;
}
```

**Tests**: `packages/shared/src/utils/validation.test.ts`

```typescript
describe('validateShape', () => {
  const validShape: Shape = {
    id: 'abc123',
    type: DrawingTool.PEN,
    points: [0, 0, 10, 10],
    style: {
      color: '#FF0000',
      lineWidth: 5,
      opacity: 1,
    },
    peerId: 'peer1',
    timestamp: Date.now(),
  };

  it('should accept valid shape', () => {
    expect(() => validateShape(validShape)).not.toThrow();
  });

  it('should reject invalid type', () => {
    const invalid = { ...validShape, type: 'INVALID' };
    expect(() => validateShape(invalid)).toThrow('Invalid shape type');
  });

  it('should reject too many points', () => {
    const invalid = {
      ...validShape,
      points: new Array(20000).fill(0),
    };
    expect(() => validateShape(invalid)).toThrow('Points array too large');
  });

  it('should reject invalid color', () => {
    const invalid = {
      ...validShape,
      style: { ...validShape.style, color: 'red' },
    };
    expect(() => validateShape(invalid)).toThrow('Invalid color format');
  });

  it('should sanitize text content', () => {
    const xssShape = {
      ...validShape,
      type: DrawingTool.TEXT,
      text: '<script>alert("XSS")</script>Hello',
    };
    const clean = validateShape(xssShape);
    expect(clean.text).toBe('Hello');
  });
});
```

#### Task 1.2: Create Rate Limiter

**File**: `packages/frontend/src/utils/rate-limiter.ts`

```typescript
export class RateLimiter {
  private timestamps: Map<string, number[]> = new Map();

  constructor(
    private readonly windowMs: number,
    private readonly maxRequests: number
  ) {}

  isAllowed(key: string): boolean {
    const now = Date.now();
    const keyTimestamps = this.timestamps.get(key) || [];

    // Remove timestamps outside window
    const validTimestamps = keyTimestamps.filter(
      (ts) => now - ts < this.windowMs
    );

    if (validTimestamps.length >= this.maxRequests) {
      console.warn(`Rate limit exceeded for ${key}`);
      return false;
    }

    validTimestamps.push(now);
    this.timestamps.set(key, validTimestamps);
    return true;
  }

  reset(key: string): void {
    this.timestamps.delete(key);
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, timestamps] of this.timestamps) {
      const valid = timestamps.filter((ts) => now - ts < this.windowMs);
      if (valid.length === 0) {
        this.timestamps.delete(key);
      } else {
        this.timestamps.set(key, valid);
      }
    }
  }
}
```

#### Task 1.3: Integrate Validation in Message Router

**File**: `packages/frontend/src/hooks/useMessageRouter.ts`

```typescript
import { validateShape, ValidationError } from '@whiteboard/shared';
import { RateLimiter } from '../utils/rate-limiter';

// Rate limiters
const shapeRateLimiter = new RateLimiter(1000, 50); // 50 shapes/sec
const cursorRateLimiter = new RateLimiter(1000, 30); // 30 cursor updates/sec

export function useMessageRouter() {
  const handleMessage = (message: WhiteboardMessage, peerId: string) => {
    try {
      switch (message.type) {
        case 'SHAPE_ADDED':
          // Rate limit check
          if (!shapeRateLimiter.isAllowed(peerId)) {
            console.warn(`Shape rate limit exceeded for peer ${peerId}`);
            showWarning(`Peer ${peerId} is sending too many shapes`);
            return;
          }

          // Validate shape
          const validatedShape = validateShape(message.payload.shape);
          addShape(validatedShape);
          break;

        case 'CURSOR_MOVE':
          if (!cursorRateLimiter.isAllowed(peerId)) {
            return; // Silently drop excess cursor updates
          }

          updateCursor(peerId, message.payload);
          break;

        // ... other message types
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        console.error(`Validation error from peer ${peerId}:`, error.message);
        showError(`Received invalid data from peer ${peerId}`);
      } else {
        console.error('Unexpected error:', error);
      }
    }
  };

  return { handleMessage };
}
```

**Dependencies**: `pnpm add dompurify` (frontend + shared)

---

### Week 2: Room Ownership & Moderation

#### Task 2.1: Backend Room Management

**File**: `packages/backend/src/services/room-manager.ts`

```typescript
export interface Room {
  id: string;
  ownerId: string; // First joiner
  peers: Set<string>;
  locked: boolean; // No new joins if true
  createdAt: number;
}

export class RoomManager {
  private rooms: Map<string, Room> = new Map();

  joinRoom(roomId: string, peerId: string): JoinRoomResult {
    let room = this.rooms.get(roomId);

    if (!room) {
      // Create new room, joiner becomes owner
      room = {
        id: roomId,
        ownerId: peerId,
        peers: new Set([peerId]),
        locked: false,
        createdAt: Date.now(),
      };
      this.rooms.set(roomId, room);
      return { success: true, isOwner: true, peers: Array.from(room.peers) };
    }

    if (room.locked) {
      return { success: false, reason: 'Room is locked' };
    }

    room.peers.add(peerId);
    return {
      success: true,
      isOwner: room.ownerId === peerId,
      peers: Array.from(room.peers),
    };
  }

  kickPeer(roomId: string, kickerPeerId: string, targetPeerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room || room.ownerId !== kickerPeerId) {
      return false; // Only owner can kick
    }

    room.peers.delete(targetPeerId);
    return true;
  }

  lockRoom(roomId: string, requestorPeerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room || room.ownerId !== requestorPeerId) {
      return false;
    }

    room.locked = true;
    return true;
  }

  transferOwnership(roomId: string, newOwnerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room || !room.peers.has(newOwnerId)) {
      return false;
    }

    room.ownerId = newOwnerId;
    return true;
  }
}
```

#### Task 2.2: Signaling Protocol Updates

**File**: `packages/shared/src/types/signaling.ts`

```typescript
export type SignalingMessage =
  | { type: 'JOIN_ROOM'; roomId: string; peerId: string }
  | { type: 'KICK_PEER'; targetPeerId: string } // NEW
  | { type: 'LOCK_ROOM' } // NEW
  | { type: 'TRANSFER_OWNERSHIP'; newOwnerId: string } // NEW
  // ... existing messages

export type ServerMessage =
  | { type: 'JOIN_SUCCESS'; isOwner: boolean; peers: string[] }
  | { type: 'JOIN_FAILED'; reason: string }
  | { type: 'PEER_KICKED'; peerId: string } // NEW
  | { type: 'ROOM_LOCKED' } // NEW
  | { type: 'OWNERSHIP_TRANSFERRED'; newOwnerId: string } // NEW
  // ... existing messages
```

#### Task 2.3: Frontend Room Settings UI

**File**: `packages/frontend/src/components/RoomSettings.tsx`

```tsx
export function RoomSettings({ isOwner, peers, roomId }: Props) {
  const { kickPeer, lockRoom } = useWebRTC();
  const [isLocked, setIsLocked] = useState(false);

  if (!isOwner) return null;

  return (
    <div className="room-settings">
      <h3>Room Settings</h3>

      <div className="peer-list">
        <h4>Peers ({peers.length})</h4>
        {peers.map((peer) => (
          <div key={peer.id} className="peer-item">
            <span>{peer.id === localPeerId ? '👑 You (Owner)' : `👤 ${peer.id}`}</span>
            {peer.id !== localPeerId && (
              <button
                onClick={() => kickPeer(peer.id)}
                className="kick-btn"
                aria-label={`Kick peer ${peer.id}`}
              >
                Kick ❌
              </button>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={() => {
          lockRoom();
          setIsLocked(true);
        }}
        disabled={isLocked}
        className="lock-room-btn"
      >
        {isLocked ? '🔒 Room Locked' : '🔓 Lock Room'}
      </button>
    </div>
  );
}
```

---

### Week 3: CSP Headers & HTTPS

#### Task 3.1: Security Middleware

**File**: `packages/backend/src/middleware/security.ts`

```typescript
import { Request, Response, NextFunction } from 'express';

export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // Content Security Policy
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'", // Vite needs unsafe-inline in dev
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self' ws://localhost:3001 wss://*.yourdomain.com",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
}

export function httpsRedirect(req: Request, res: Response, next: NextFunction) {
  if (process.env.NODE_ENV === 'production' && req.header('x-forwarded-proto') !== 'https') {
    res.redirect(`https://${req.header('host')}${req.url}`);
  } else {
    next();
  }
}
```

**File**: `packages/backend/src/app.ts`

```typescript
import { securityHeaders, httpsRedirect } from './middleware/security';

const app = express();

// Apply security middleware
app.use(httpsRedirect);
app.use(securityHeaders);

// ... rest of app
```

---

## Testing Strategy

### Unit Tests
- ✅ `validation.test.ts` - All validation rules
- ✅ `rate-limiter.test.ts` - Rate limiting logic
- ✅ `room-manager.test.ts` - Room ownership, kick, lock

### Integration Tests
- ✅ Message validation in `useMessageRouter.test.ts`
- ✅ Room settings integration test

### Security Tests
- ✅ XSS injection attempts
- ✅ DoS via large points array
- ✅ Message spam rate limiting
- ✅ Unauthorized kick attempts

---

## Rollout Plan

1. **Development**: Implement all features with extensive logging
2. **Testing**: Run security penetration tests
3. **Staging**: Deploy with CSP in report-only mode
4. **Production**: Enable CSP enforcement, monitor errors

---

## Success Criteria

- ✅ All shapes validated before rendering
- ✅ Rate limiting blocks >50 shapes/sec
- ✅ XSS attacks prevented (penetration tested)
- ✅ Room owner can kick peers
- ✅ CSP headers active in production
- ✅ HTTPS enforced in production
- ✅ Zero security-related crashes

---

**Dependencies**:
- DOMPurify: `pnpm add dompurify`
- Types: `pnpm add -D @types/dompurify`

**Estimated Timeline**: 2-3 weeks (1 developer)

**Risk Level**: Medium (requires careful testing to avoid breaking existing functionality)
