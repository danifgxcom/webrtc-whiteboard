# Spec 03: Real-Time Collaboration

**Version**: 1.0
**Status**: ✅ Implemented
**Priority**: P0 (Core Functionality)
**Created**: 2024-12-13 (Retroactive)
**Implemented**: 2024-12

---

## Overview

Enable real-time peer-to-peer collaboration using WebRTC for low-latency communication in LAN environments. Users can draw together on a shared whiteboard, see each other's cursors, and communicate via video/audio.

## Goals

- Direct P2P communication via WebRTC data channels
- <100ms latency for drawing actions
- Support 2-10 simultaneous peers per room
- Room-based sessions with shareable links
- Cursor tracking with peer identification
- Video/audio calls between participants
- File sharing via P2P data channels

## Non-Goals

- TURN server support for non-LAN environments
- Persistent chat history (messages not stored)
- User authentication (room URL is access control)
- Large-scale rooms (10+ participants)

---

## Architecture

### Three-Layer Architecture

1. **Signaling Server** (Backend - WebSocket)
   - Room management
   - WebRTC offer/answer/ICE candidate relay
   - Peer discovery
   - Does NOT handle drawing data

2. **WebRTC Manager** (Frontend - P2P)
   - RTCPeerConnection management
   - Data channel creation
   - Media stream handling (video/audio)
   - Direct peer-to-peer communication

3. **Application Layer** (Frontend - React)
   - Drawing state management
   - Cursor tracking
   - File transfer UI
   - Video grid layout

---

## Functional Requirements

### FR-01: Room Creation & Joining

**Acceptance Criteria**:
- Room ID generated from URL (or auto-generated UUID)
- Shareable room link: `http://localhost:5173/?room=abc123`
- "Copy Link" button for easy sharing
- Automatic reconnection on network issues

**Flow**:
```
1. User opens app → reads roomId from URL or generates new UUID
2. Frontend connects to WebSocket signaling server
3. Sends JOIN_ROOM message with roomId and peerId
4. Server responds with list of existing peers in room
5. Frontend initiates WebRTC connection to each peer
```

### FR-02: WebRTC P2P Connection

**Acceptance Criteria**:
- Each peer creates RTCPeerConnection to every other peer (mesh topology)
- ICE candidates exchanged via signaling server
- Data channels established for drawing/messages
- Connection status visible in UI

**WebRTC Setup**:
```typescript
const peerConnection = new RTCPeerConnection({
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
});

// Create data channel for whiteboard messages
const dataChannel = peerConnection.createDataChannel('whiteboard', {
  ordered: true,
  maxRetransmits: 3,
});

// Handle incoming data
dataChannel.onmessage = (event) => {
  const message = JSON.parse(event.data);
  handleWhiteboardMessage(message);
};
```

### FR-03: Drawing Synchronization

**Acceptance Criteria**:
- All drawing actions sent to peers via data channel
- Shapes appear on all peer canvases
- <100ms latency for LAN connections
- No drawing data goes through signaling server

**Message Format**:
```typescript
interface WhiteboardMessage {
  type: 'SHAPE_ADDED' | 'SHAPE_REMOVED' | 'CLEAR';
  payload: {
    shape?: Shape;
    shapeId?: string;
  };
  peerId: string;
  timestamp: number;
}
```

**Sync Flow**:
```
1. User draws shape locally
2. Shape rendered immediately on own canvas (optimistic UI)
3. Message sent to all peers via data channel
4. Peers receive message, validate, and render shape
5. Shape added to peer's history for undo/redo
```

### FR-04: Cursor Tracking

**Acceptance Criteria**:
- See other users' cursor positions in real-time
- Cursor labeled with peer ID or name
- Throttled to 30 updates/second to save bandwidth
- Cursors disappear when peer leaves

**Message Format**:
```typescript
interface CursorMessage {
  type: 'CURSOR_MOVE';
  payload: {
    x: number;
    y: number;
    peerId: string;
  };
}
```

**Rendering**:
```typescript
// Konva Circle + Label for each peer cursor
new Konva.Circle({
  x: cursor.x,
  y: cursor.y,
  radius: 5,
  fill: peerColor,
});

new Konva.Label({
  x: cursor.x + 10,
  y: cursor.y - 10,
  text: `Peer ${cursor.peerId.slice(0, 6)}`,
});
```

### FR-05: Video/Audio Calls

**Acceptance Criteria**:
- Start/stop video call button in UI
- Grid layout for multiple participants
- Mute audio/video controls
- Screen sharing support

**Media Stream Setup**:
```typescript
// Get local media stream
const localStream = await navigator.mediaDevices.getUserMedia({
  video: true,
  audio: true,
});

// Add tracks to peer connection
localStream.getTracks().forEach((track) => {
  peerConnection.addTrack(track, localStream);
});

// Receive remote streams
peerConnection.ontrack = (event) => {
  const [remoteStream] = event.streams;
  displayRemoteVideo(remoteStream, peerId);
};
```

### FR-06: File Sharing

**Acceptance Criteria**:
- Drag-and-drop or button to select file
- Progress bar during transfer
- Download button when file received
- Max file size: 100MB (configurable)

**File Transfer**:
```typescript
// Send file in chunks (16KB each)
const CHUNK_SIZE = 16384;
for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
  const chunk = file.slice(offset, offset + CHUNK_SIZE);
  dataChannel.send(await chunk.arrayBuffer());
}
```

---

## Technical Specifications

### Signaling Protocol

**Messages** (WebSocket):
```typescript
// Client → Server
type SignalingMessage =
  | { type: 'JOIN_ROOM'; roomId: string; peerId: string }
  | { type: 'OFFER'; targetPeerId: string; offer: RTCSessionDescriptionInit }
  | { type: 'ANSWER'; targetPeerId: string; answer: RTCSessionDescriptionInit }
  | { type: 'ICE_CANDIDATE'; targetPeerId: string; candidate: RTCIceCandidate }
  | { type: 'LEAVE_ROOM' };

// Server → Client
type ServerMessage =
  | { type: 'PEERS'; peers: string[] }
  | { type: 'PEER_JOINED'; peerId: string }
  | { type: 'PEER_LEFT'; peerId: string }
  | { type: 'OFFER'; fromPeerId: string; offer: RTCSessionDescriptionInit }
  | { type: 'ANSWER'; fromPeerId: string; answer: RTCSessionDescriptionInit }
  | { type: 'ICE_CANDIDATE'; fromPeerId: string; candidate: RTCIceCandidate };
```

### State Management

**WebRTCContext**:
```typescript
interface WebRTCContextValue {
  peers: Map<string, RTCPeerConnection>;
  dataChannels: Map<string, RTCDataChannel>;
  localPeerId: string;
  roomId: string;
  connectionStatus: 'disconnected' | 'connecting' | 'connected';
  sendMessage: (message: WhiteboardMessage) => void;
  sendCursorUpdate: (x: number, y: number) => void;
  sendFile: (file: File, targetPeerId: string) => Promise<void>;
}
```

**WhiteboardContext**:
```typescript
interface WhiteboardContextValue {
  shapes: Shape[];
  peerCursors: Map<string, { x: number; y: number }>;
  addShape: (shape: Shape) => void;
  removeShape: (shapeId: string) => void;
  clearAll: () => void;
  undo: () => void;
  redo: () => void;
}
```

---

## UI/UX Requirements

### Connection Status Indicator

```
🟢 Connected (3 peers)  ← Green when connected
🟡 Connecting...        ← Yellow during handshake
🔴 Disconnected         ← Red when offline
```

### Room Controls

```
Header:
  [WebRTC Whiteboard]  [📋 Copy Link]  [🟢 Connected (3 peers)]
```

### Video Grid

```
┌────────┬────────┬────────┐
│ You    │ Peer A │ Peer B │
│ [video]│ [video]│ [video]│
│ [🎤 🎥]│        │        │
└────────┴────────┴────────┘
```

---

## Testing Requirements

### Unit Tests

```typescript
describe('WebRTC Manager', () => {
  it('should create peer connection on JOIN_ROOM', async () => {
    const manager = new WebRTCManager();
    await manager.joinRoom('test-room');
    expect(manager.peers.size).toBeGreaterThan(0);
  });

  it('should send drawing message to all peers', () => {
    const sendSpy = vi.spyOn(dataChannel, 'send');
    manager.sendMessage({ type: 'SHAPE_ADDED', payload: mockShape });
    expect(sendSpy).toHaveBeenCalledTimes(manager.peers.size);
  });
});
```

### Integration Tests

- Two clients can join same room and see each other
- Drawing on one client appears on the other <100ms
- Cursor moves are visible in real-time
- File transfer completes successfully

---

## Performance Requirements

- **Latency**: <100ms for drawing sync (LAN)
- **Throughput**: Support 10 simultaneous drawing actions/second
- **Video**: 720p at 30fps per stream
- **Memory**: <200MB for 5-peer session

---

## Security Considerations

**Current** (Implemented):
- WebSocket origin validation (CORS)
- Room ID provides basic access control

**Missing** (See security spec):
- No room ownership/kick mechanism
- No input validation on shapes
- No rate limiting
- No encryption (WebRTC encrypts by default, but no room passwords)

---

## Success Metrics

- ✅ P2P connection established <2s
- ✅ Drawing latency <100ms
- ✅ Support 5+ peers simultaneously
- ✅ Video calls working with 3+ participants
- ✅ File sharing working for files up to 100MB
- ✅ Cursor tracking smooth (30fps)

---

## Implementation Status

**Status**: ✅ Completed (December 2024)

**Components Created**:
- `WebRTCContext.tsx` - WebRTC state management
- `useSignaling.ts` - WebSocket signaling hook
- `useWebRTC.ts` - P2P connection management
- `useCursors.ts` - Cursor tracking
- `useVideoAudio.ts` - Media streams
- `useFileSharing.ts` - File transfer
- `ConnectionStatus.tsx` - UI component
- `VideoGrid.tsx` - Video call layout
- Backend: `signaling-service.ts`, `room-manager.ts`

**Tests**:
- ✅ Unit tests for WebRTC manager
- ✅ Integration tests for room join/leave
- ✅ Manual testing with 2-5 peers

---

## Related Specs

- [01-drawing-tools](./01-drawing-tools-v1.0.md) - Tools being synchronized
- [05-security](./05-security-v2.0.md) - Security enhancements needed
- [06-video-audio](./06-video-audio-v1.0.md) - Detailed video/audio spec

---

**Last Updated**: 2024-12-13
**Next Review**: Phase 4 (Add security, rate limiting, validation)
