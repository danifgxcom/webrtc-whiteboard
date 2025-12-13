# Spec 05: Security Hardening

**Version**: 2.0 (New Feature)
**Status**: 🔴 Not Implemented
**Priority**: P0 (CRITICAL - Required for Production)
**Created**: 2024-12-13
**Target**: Phase 4

---

## Overview

Implement comprehensive security measures to protect users from malicious peers, prevent denial-of-service attacks, and ensure safe operation in untrusted network environments.

**Current Security Gaps**:
- ❌ No input validation on shapes from peers
- ❌ No rate limiting (spam/DoS possible)
- ❌ No room ownership (anyone can kick others)
- ❌ No Content Security Policy headers
- ❌ Text content not sanitized (XSS risk)
- ❌ No HTTPS enforcement

---

## Goals

- **Prevent Attacks**: XSS, DoS, injection attacks
- **Room Control**: First joiner becomes owner, can kick peers
- **Input Validation**: All peer messages validated before processing
- **Rate Limiting**: Prevent spam and resource exhaustion
- **CSP Headers**: Prevent script injection
- **Secure Defaults**: HTTPS in production, secure cookies

## Non-Goals

- User authentication with passwords (out of scope)
- End-to-end encryption beyond WebRTC (WebRTC already encrypts)
- DDoS protection at infrastructure level (use Cloudflare/reverse proxy)
- CAPTCHA for room creation

---

## Threat Model

### Threat 1: Malicious Peer - XSS via Text Tool
**Scenario**: Attacker joins room, sends text shape with `<script>alert('XSS')</script>`

**Current Risk**: ⚠️ HIGH - Text rendered without sanitization

**Mitigation**:
```typescript
import DOMPurify from 'dompurify';

function validateTextShape(shape: Shape): Shape {
  if (shape.type === DrawingTool.TEXT && shape.text) {
    shape.text = DOMPurify.sanitize(shape.text, {
      ALLOWED_TAGS: [], // Strip all HTML tags
      ALLOWED_ATTR: [],
    });
  }
  return shape;
}
```

### Threat 2: Denial of Service - Massive Points Array
**Scenario**: Attacker sends shape with 1 million points, freezes UI

**Current Risk**: ⚠️ HIGH - No validation on points array length

**Mitigation**:
```typescript
const MAX_POINTS = 10000; // ~5000 mousemove events at 60fps for 83s

function validateShape(shape: Shape): boolean {
  if (!Object.values(DrawingTool).includes(shape.type)) {
    throw new Error('Invalid shape type');
  }

  if (shape.points.length > MAX_POINTS) {
    throw new Error(`Points array too large: ${shape.points.length}`);
  }

  if (shape.style.lineWidth < 1 || shape.style.lineWidth > 100) {
    throw new Error('Invalid lineWidth');
  }

  // Validate color is hex format
  if (!/^#[0-9A-F]{6}$/i.test(shape.style.color)) {
    throw new Error('Invalid color format');
  }

  return true;
}
```

### Threat 3: Message Spam
**Scenario**: Attacker floods data channel with 1000 shapes/second

**Current Risk**: ⚠️ MEDIUM - No rate limiting

**Mitigation**:
```typescript
class RateLimiter {
  private timestamps: Map<string, number[]> = new Map();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(windowMs = 1000, maxRequests = 50) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  isAllowed(peerId: string): boolean {
    const now = Date.now();
    const peerTimestamps = this.timestamps.get(peerId) || [];

    // Remove timestamps outside the window
    const validTimestamps = peerTimestamps.filter(
      (ts) => now - ts < this.windowMs
    );

    if (validTimestamps.length >= this.maxRequests) {
      console.warn(`Rate limit exceeded for peer ${peerId}`);
      return false;
    }

    validTimestamps.push(now);
    this.timestamps.set(peerId, validTimestamps);
    return true;
  }
}

// Usage in message handler
const rateLimiter = new RateLimiter(1000, 50); // 50 msgs/second

dataChannel.onmessage = (event) => {
  const message = JSON.parse(event.data);

  if (!rateLimiter.isAllowed(message.peerId)) {
    console.warn('Message dropped due to rate limit');
    return;
  }

  handleMessage(message);
};
```

### Threat 4: No Room Ownership
**Scenario**: Multiple peers join, no one can moderate or remove bad actors

**Current Risk**: ⚠️ MEDIUM - No access control

**Mitigation**:
```typescript
interface Room {
  id: string;
  ownerId: string; // First joiner
  peers: Set<string>;
  createdAt: number;
}

// Backend: Track room ownership
class RoomManager {
  private rooms: Map<string, Room> = new Map();

  joinRoom(roomId: string, peerId: string): { isOwner: boolean } {
    let room = this.rooms.get(roomId);

    if (!room) {
      // First joiner becomes owner
      room = {
        id: roomId,
        ownerId: peerId,
        peers: new Set([peerId]),
        createdAt: Date.now(),
      };
      this.rooms.set(roomId, room);
      return { isOwner: true };
    }

    room.peers.add(peerId);
    return { isOwner: room.ownerId === peerId };
  }

  kickPeer(roomId: string, kickerPeerId: string, targetPeerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room || room.ownerId !== kickerPeerId) {
      return false; // Only owner can kick
    }

    room.peers.delete(targetPeerId);
    return true;
  }
}

// Frontend: UI for owner
{isOwner && (
  <button onClick={() => kickPeer(targetPeerId)}>
    Kick {targetPeerId}
  </button>
)}
```

### Threat 5: No Content Security Policy
**Scenario**: Malicious script injected via compromised dependency

**Current Risk**: ⚠️ LOW - Modern frameworks provide some protection

**Mitigation**:
```typescript
// Backend: Set CSP headers
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline'; " + // Vite needs unsafe-inline in dev
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; " +
    "connect-src 'self' ws://localhost:3001 wss://yourdomain.com; " +
    "font-src 'self'; " +
    "object-src 'none'; " +
    "base-uri 'self'; " +
    "form-action 'self';"
  );

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');

  next();
});
```

---

## Functional Requirements

### FR-01: Shape Validation

**Acceptance Criteria**:
- All shapes validated before rendering
- Invalid shapes logged and dropped
- Error shown to user: "Received invalid data from peer"

**Validation Rules**:
```typescript
interface ShapeValidationRules {
  type: 'enum'; // Must be in DrawingTool enum
  points: {
    minLength: 4;     // At least 2 coordinates
    maxLength: 20000; // ~10000 points max
  };
  style: {
    lineWidth: { min: 1; max: 100 };
    color: /^#[0-9A-F]{6}$/i;
    opacity: { min: 0; max: 1 };
  };
  text: {
    maxLength: 1000; // Prevent huge text blocks
    sanitize: true;  // DOMPurify
  };
}
```

### FR-02: Rate Limiting

**Acceptance Criteria**:
- 50 messages/second per peer (drawing actions)
- 30 messages/second for cursor updates
- Exceeded peers temporarily blocked (5s cooldown)
- UI warning: "Peer X sending too many messages"

**Implementation**:
- Per-peer rate limiter in `useMessageRouter.ts`
- Separate limits for SHAPE_ADDED vs CURSOR_MOVE
- Exponential backoff for repeat offenders

### FR-03: Room Ownership

**Acceptance Criteria**:
- First joiner becomes owner (stored in backend)
- Owner can kick peers (sends KICK message via signaling)
- Owner can lock room (no new joins)
- Owner role transferred if owner leaves (to next oldest peer)

**UI**:
```
Peers (3):
  👑 You (Owner)        [Room Settings ⚙️]
  👤 Peer abc123        [Kick ❌]
  👤 Peer def456        [Kick ❌]

Room Settings:
  [🔒 Lock Room] - Prevent new joins
  [🚪 Leave & Transfer Ownership]
```

### FR-04: Content Security Policy

**Acceptance Criteria**:
- CSP headers set in production
- No inline scripts in production build
- All resources loaded from same origin or whitelisted CDNs
- Report-URI endpoint for CSP violations (optional)

### FR-05: HTTPS Enforcement

**Acceptance Criteria**:
- Production redirects HTTP → HTTPS
- WebSocket uses WSS in production
- Secure cookies (if session cookies added later)
- HSTS header set

**Backend**:
```typescript
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.header('x-forwarded-proto') !== 'https') {
      res.redirect(`https://${req.header('host')}${req.url}`);
    } else {
      next();
    }
  });

  app.use((req, res, next) => {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
}
```

---

## Testing Requirements

### Security Tests

```typescript
describe('Shape Validation', () => {
  it('should reject shape with invalid type', () => {
    const maliciousShape = { type: 'MALICIOUS', points: [0, 0, 10, 10] };
    expect(() => validateShape(maliciousShape)).toThrow('Invalid shape type');
  });

  it('should reject shape with too many points', () => {
    const hugeShape = {
      type: DrawingTool.PEN,
      points: new Array(50000).fill(0),
    };
    expect(() => validateShape(hugeShape)).toThrow('Points array too large');
  });

  it('should sanitize text content', () => {
    const xssShape = {
      type: DrawingTool.TEXT,
      text: '<script>alert("XSS")</script>Hello',
    };
    const clean = validateTextShape(xssShape);
    expect(clean.text).toBe('Hello');
    expect(clean.text).not.toContain('<script>');
  });
});

describe('Rate Limiting', () => {
  it('should allow 50 messages in 1 second', () => {
    const limiter = new RateLimiter(1000, 50);
    for (let i = 0; i < 50; i++) {
      expect(limiter.isAllowed('peer1')).toBe(true);
    }
  });

  it('should block 51st message', () => {
    const limiter = new RateLimiter(1000, 50);
    for (let i = 0; i < 50; i++) {
      limiter.isAllowed('peer1');
    }
    expect(limiter.isAllowed('peer1')).toBe(false);
  });
});
```

### Penetration Testing Checklist

- [ ] XSS via text tool (try various payloads)
- [ ] DoS via large points array (10000+ points)
- [ ] Message spam (1000 shapes/second)
- [ ] Invalid color codes (malformed hex)
- [ ] Negative line widths
- [ ] Non-existent DrawingTool types
- [ ] Oversized file transfers (>100MB)

---

## Implementation Plan

### Phase 1: Input Validation (Week 1)

**Tasks**:
1. Create `validateShape()` function in `shared/utils/validation.ts`
2. Add DOMPurify dependency: `pnpm add dompurify`
3. Call validation in `useMessageRouter.ts` before processing messages
4. Add error logging and user notifications
5. Write unit tests for all validation rules

**Files**:
- `packages/shared/src/utils/validation.ts` (NEW)
- `packages/frontend/src/hooks/useMessageRouter.ts` (MODIFY)

### Phase 2: Rate Limiting (Week 1)

**Tasks**:
1. Create `RateLimiter` class
2. Integrate in message handlers (separate limits for shapes vs cursors)
3. Add UI warning when peer rate-limited
4. Test with automated spam script

**Files**:
- `packages/frontend/src/utils/rate-limiter.ts` (NEW)
- `packages/frontend/src/hooks/useMessageRouter.ts` (MODIFY)

### Phase 3: Room Ownership (Week 2)

**Tasks**:
1. Add `ownerId` field to Room interface in backend
2. Implement `kickPeer()` in RoomManager
3. Add KICK message type to signaling protocol
4. Create RoomSettings UI component for owner
5. Handle owner transfer on leave

**Files**:
- `packages/backend/src/services/room-manager.ts` (MODIFY)
- `packages/shared/src/types/signaling.ts` (MODIFY)
- `packages/frontend/src/components/RoomSettings.tsx` (NEW)

### Phase 4: CSP & HTTPS (Week 2)

**Tasks**:
1. Add CSP middleware to Express app
2. Configure Vite to avoid inline scripts in production
3. Add HTTPS redirect and HSTS header
4. Test CSP with browser dev tools

**Files**:
- `packages/backend/src/middleware/security.ts` (NEW)
- `packages/backend/src/app.ts` (MODIFY)
- `vite.config.ts` (MODIFY)

---

## Success Metrics

- ✅ Zero XSS vulnerabilities (penetration tested)
- ✅ No UI freezes from malicious shapes
- ✅ Rate limiting blocks >50 msgs/second
- ✅ Room owner can successfully kick peers
- ✅ CSP policy active in production
- ✅ HTTPS enforced in production
- ✅ All validation tests passing (100% coverage)

---

## Rollout Plan

### Development
- Implement all features with logging
- Test with mock malicious peer

### Staging
- Run penetration tests
- Verify CSP doesn't break functionality
- Test HTTPS redirect

### Production
- Enable CSP in report-only mode first (1 week)
- Review CSP violation reports
- Enable enforcement mode
- Monitor error logs for false positives

---

## Open Questions

- ❓ Should we add CAPTCHA for room creation to prevent spam?
  - **Recommendation**: No, out of scope. Use rate limiting instead.

- ❓ Maximum room lifetime? Auto-delete after 24h inactivity?
  - **Recommendation**: Yes, add room cleanup cron job.

- ❓ WebSocket authentication via JWT?
  - **Recommendation**: Not needed for v1. Room ID is sufficient.

---

## Related Specs

- [03-realtime-collaboration](./03-realtime-collaboration-v1.0.md) - WebRTC system being secured
- [06-accessibility](./06-accessibility-v2.0.md) - Accessibility for security UI
- [07-testing](./07-testing-v2.0.md) - Security testing strategy

---

**Last Updated**: 2024-12-13
**Next Review**: After Phase 4 implementation (security hardening complete)
