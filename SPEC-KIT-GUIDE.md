# Guía de Implementación de GitHub Spec Kit

## 📚 Tabla de Contenidos
1. [¿Qué es GitHub Spec Kit?](#qué-es-github-spec-kit)
2. [Las 4 Fases del Desarrollo](#las-4-fases-del-desarrollo)
3. [Instalación y Setup](#instalación-y-setup)
4. [Specs Retroactivas para el Estado Actual](#specs-retroactivas-para-el-estado-actual)
5. [Versionado y Nuevas Funcionalidades](#versionado-y-nuevas-funcionalidades)
6. [Funcionalidad Faltante Crítica](#funcionalidad-faltante-crítica)
7. [Roadmap de Implementación](#roadmap-de-implementación)

---

## ¿Qué es GitHub Spec Kit?

GitHub Spec Kit es un toolkit open-source lanzado por GitHub en septiembre 2024 que implementa **Spec-Driven Development (SDD)** - una metodología para trabajar con AI coding agents de forma estructurada.

### Problema que Resuelve

En lugar de "vibe coding" (escribir código sin especificaciones claras), Spec Kit propone:
- **Especificar primero**: Definir requisitos, motivaciones y aspectos técnicos
- **Planificar segundo**: Crear arquitectura y desglose técnico
- **Implementar último**: Dejar que AI agents ejecuten según las specs

### Beneficios

✅ **Claridad**: Todos (humanos y AI) entienden qué se está construyendo
✅ **Trazabilidad**: Decisiones documentadas con contexto
✅ **Consistencia**: Cambios alineados con arquitectura original
✅ **Calidad**: Checkpoints de validación en cada fase
✅ **Colaboración**: Specs compartidas entre equipo y AI agents

### Recursos Oficiales

- **Repositorio**: https://github.com/github/spec-kit
- **Blog oficial**: https://github.blog/ai-and-ml/generative-ai/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/
- **Guía Microsoft**: https://developer.microsoft.com/blog/spec-driven-development-spec-kit

---

## Las 4 Fases del Desarrollo

### Fase 1: CONSTITUTION (Constitución del Proyecto)
**Comando**: `/speckit.constitution`

**Propósito**: Establecer los principios rectores del proyecto

**Contenido**:
```markdown
# Project Constitution

## Project Vision
[¿Qué problema resuelve? ¿Para quién?]

## Guiding Principles
[Valores fundamentales: performance, UX, seguridad, etc.]

## Technical Philosophy
[Stack tecnológico preferido, patrones arquitectónicos]

## Non-Goals
[Qué NO es este proyecto]

## Success Criteria
[Cómo medimos el éxito]
```

**Para tu Whiteboard**:
- Vision: Pizarra colaborativa P2P para LANs sin dependencia de servidores cloud
- Principles: Low latency, privacy-first, open-source
- Tech: WebRTC, TypeScript, React, no backend persistence
- Non-goals: No es un Miro/Figma enterprise, no reemplaza videoconferencias profesionales

---

### Fase 2: SPECIFICATION (Especificación de Requisitos)
**Comando**: `/speckit.specify`

**Propósito**: Documentar QUÉ se construye y POR QUÉ

**Contenido**:
```markdown
# Feature Specification

## Overview
[Descripción de alto nivel]

## User Stories
- As a [role], I want [feature] so that [benefit]

## Requirements
### Functional
- [ ] Requirement 1
- [ ] Requirement 2

### Non-Functional
- Performance: [métricas]
- Security: [requisitos]
- Accessibility: [nivel WCAG]

## Success Metrics
[KPIs medibles]

## Out of Scope
[Qué NO incluye esta spec]
```

**Para tu Whiteboard**:
- User Stories: "Como profesor, quiero compartir mi pantalla para mostrar diapositivas"
- Functional: Drawing tools, real-time sync, undo/redo, file sharing
- Non-functional: <100ms latency P2P, E2E encryption, WCAG AA

---

### Fase 3: PLAN (Plan Técnico de Implementación)
**Comando**: `/speckit.plan`

**Propósito**: Definir CÓMO se construye técnicamente

**Contenido**:
```markdown
# Implementation Plan

## Architecture
[Diagramas de componentes, flujo de datos]

## Tech Stack
- Frontend: [tecnologías]
- Backend: [tecnologías]
- Infrastructure: [hosting, CI/CD]

## Data Models
[Schemas, tipos TypeScript]

## API Design
[Endpoints, mensajes WebRTC]

## Security Considerations
[Autenticación, autorización, encriptación]

## Testing Strategy
[Unit, integration, E2E]

## Deployment Plan
[Staging, production, rollback]
```

**Para tu Whiteboard**:
- Architecture: Monorepo (shared, frontend, backend signaling)
- Tech: React 18, Konva.js, WebRTC, WebSockets
- Data: Shapes (PathShape, RectangleShape, etc.)
- Security: P2P encryption, no server-side storage

---

### Fase 4: TASKS (Tareas Ejecutables)
**Comando**: `/speckit.tasks`

**Propósito**: Desglosar en work items concretos para AI agents

**Contenido**:
```markdown
# Task List

## Epic: [Feature Name]

### Task 1: [Nombre]
**Priority**: High/Medium/Low
**Estimated Effort**: Small/Medium/Large
**Dependencies**: [Task IDs]
**Acceptance Criteria**:
- [ ] Criterio 1
- [ ] Criterio 2
**Technical Notes**:
[Detalles de implementación]

### Task 2: [...]
```

**Para tu Whiteboard**:
- Task: "Implement BrushSettings component"
- Priority: Medium
- Effort: Small
- AC: Slider 1-50px, 3 shape buttons, localStorage persistence

---

## Instalación y Setup

### 1. Instalar Spec Kit CLI

```bash
# Via npm
npm install -g @github/spec-kit

# Via pnpm
pnpm add -g @github/spec-kit

# Verificar instalación
speckit --version
```

### 2. Inicializar en tu Proyecto

```bash
cd /home/danifgx/IdeaProjects/webrtcidea

# Inicializar Spec Kit (elige 'claude' como AI agent)
speckit init --agent claude

# Esto crea la estructura:
# .speckit/
# ├── constitution.md
# ├── specs/
# ├── plans/
# ├── tasks/
# └── memory/
```

### 3. Configurar para Claude Code

El CLI detectará automáticamente que estás usando Claude Code y configurará los comandos slash apropiados.

---

## Specs Retroactivas para el Estado Actual

Como ya tienes la aplicación construida, vamos a crear las specs "hacia atrás" documentando lo que existe.

### Paso 1: Crear Constitution.md

```bash
# Ejecutar en Claude Code
/speckit.constitution
```

**Contenido sugerido**:

```markdown
# WebRTC Whiteboard - Project Constitution

## Project Vision

Create a **real-time collaborative whiteboard** for LAN environments that prioritizes:
- Direct P2P communication (low latency)
- Privacy (no cloud storage)
- Rich drawing tools (professional-grade UX)
- Multi-modal collaboration (draw, video, screen share)

**Target Users**: Educators, remote teams, presenters in LAN settings

## Guiding Principles

1. **Privacy First**: All data stays P2P, server only for signaling
2. **Performance**: <100ms latency for drawing actions
3. **Simplicity**: No account creation, join via link
4. **Openness**: Open-source, CC BY-NC-SA 4.0 license
5. **Professional UX**: Compete with commercial tools in usability

## Technical Philosophy

### Stack Choices
- **TypeScript everywhere**: Type safety in shared code
- **React**: Component-based UI, hooks for state
- **WebRTC native**: No libraries that abstract too much
- **Konva.js**: Proven canvas library with performance
- **Monorepo**: Shared types between frontend/backend

### Architecture Patterns
- **Context API**: State management (not Redux overkill)
- **Custom hooks**: Reusable logic (useCursors, useWebRTC)
- **Service layer**: Network logic separated from UI
- **Optimistic updates**: UI updates before P2P confirmation

## Non-Goals

❌ **Not a Figma replacement**: No vector editing, assets library
❌ **Not enterprise SaaS**: No teams, billing, analytics
❌ **Not persistent storage**: Drawings don't save to DB
❌ **Not mobile-first**: Optimized for desktop/tablet

## Success Criteria

### V1.0 (Current State)
- ✅ 2+ users can draw simultaneously with <100ms sync
- ✅ 5+ drawing tools with professional features
- ✅ Video/audio calls work reliably
- ✅ File sharing via P2P (no server upload)
- ✅ 70%+ test coverage

### V2.0 (Future)
- [ ] Selection tool (move/resize shapes)
- [ ] Persistent storage (optional DB integration)
- [ ] Mobile responsive UI
- [ ] Accessibility WCAG AA compliance
```

### Paso 2: Crear Specifications por Feature

Crea un archivo por cada feature principal en `.speckit/specs/`:

#### `.speckit/specs/01-drawing-tools.md`

```markdown
# Feature Spec: Advanced Drawing Tools

## Overview
Professional-grade drawing tools with brush customization for collaborative whiteboarding.

## User Stories

### Epic: Drawing Tools
- **US-001**: As a teacher, I want different brush types (pen, marker, spray) so I can emphasize different concepts visually
- **US-002**: As a designer, I want to customize brush shape (round, square, flat) so I can achieve different artistic effects
- **US-003**: As a user, I want a size slider (1-50px) so I can quickly adjust stroke width
- **US-004**: As a user, I want real-time preview of brush size/shape so I know what I'm about to draw

## Requirements

### Functional Requirements

#### Drawing Tools (Priority: P0 - Critical)
- [x] **PEN**: Standard freehand drawing with customizable size/shape
- [x] **MARKER**: Semi-transparent highlighting (60% opacity, 1.5x width)
- [x] **SPRAY**: Airbrush effect with deterministic particle generation
- [x] **CALLIGRAPHY**: Angled pen effect (defaults to FLAT shape, 2x width)
- [x] **ERASER**: Pixel-perfect erasing with destination-out composition

#### Brush Customization (Priority: P0)
- [x] Size slider: 1-50px range
- [x] Shape selector: ROUND, SQUARE, FLAT
- [x] Real-time preview: Visual dot showing current size/shape
- [x] Persistence: brushShape saved to localStorage

#### Shape Tools (Priority: P0)
- [x] LINE: Straight lines with rounded caps
- [x] RECTANGLE: Border and filled variants
- [x] ELLIPSE: Border and filled variants

#### Text Tool (Priority: P1 - High)
- [x] Inline editor with real-time font preview
- [x] 6 font choices (Arial, Times New Roman, etc.)
- [x] Font size scales with lineWidth (5x multiplier)
- [x] Ctrl+Enter to confirm, Escape to cancel

### Non-Functional Requirements

#### Performance (Priority: P0)
- Drawing latency: <16ms (60fps) for local rendering
- P2P sync latency: <100ms average
- Spray particles: Deterministic random (no jank on re-renders)

#### UX (Priority: P1)
- Brush settings appear contextually (only for brush tools)
- No "Width" section clutter when not needed
- Visual feedback for all tool changes

#### Compatibility (Priority: P1)
- Backward compatible: Old shapes without brushShape render as ROUND
- Forward compatible: New brushShape property optional in DrawingStyle

## Technical Design

### Data Models

```typescript
export enum BrushShape {
  ROUND = 'round',
  SQUARE = 'square',
  FLAT = 'flat',
}

export interface DrawingStyle {
  color: string;
  lineWidth: number;
  opacity: number;
  fill?: string;
  fontFamily?: string;
  fontSize?: number;
  brushShape?: BrushShape; // Optional for backward compat
}
```

### Konva Rendering Mapping

| BrushShape | lineCap  | lineJoin | strokeWidth Multiplier |
|------------|----------|----------|------------------------|
| ROUND      | 'round'  | 'round'  | 1x                     |
| SQUARE     | 'square' | 'miter'  | 1x                     |
| FLAT       | 'square' | 'bevel'  | 2.5-3x (wider)         |

### Components

1. **BrushSettings.tsx** (NEW)
   - Props: `lineWidth`, `brushShape`, `onLineWidthChange`, `onBrushShapeChange`
   - Renders: Size slider + shape selector (3 buttons) + preview dot
   - Location: Appears below tool buttons in Toolbar (contextual)

2. **Toolbar.tsx** (MODIFIED)
   - Add `brushShape` and `onBrushShapeChange` props
   - Define `BRUSH_TOOLS` constant for conditional rendering
   - Remove standalone "Width" section (moved to BrushSettings)

3. **Whiteboard.tsx** (MODIFIED)
   - Add `brushShape` prop to WhiteboardProps
   - Include `brushShape` in shape creation (handleMouseDown)
   - Apply brush shapes in renderShape() for each tool

4. **WhiteboardContext.tsx** (MODIFIED)
   - Add `brushShape` state with localStorage persistence
   - Provide `setBrushShape` setter

## Success Metrics

### Adoption
- 80%+ of users try at least 2 different brush shapes
- Avg. 5+ brush shape changes per session

### Performance
- No regression in drawing FPS (<16ms frame time)
- localStorage read/write <1ms

### Quality
- Zero brush shape rendering bugs in production
- 100% test coverage for BrushSettings component

## Out of Scope (V1)

- ❌ Custom brush textures (watercolor, chalk)
- ❌ Pressure sensitivity (requires pen tablet API)
- ❌ Brush presets/favorites
- ❌ Per-tool brush shape memory
```

#### `.speckit/specs/02-realtime-collaboration.md`

```markdown
# Feature Spec: Real-Time P2P Collaboration

## Overview
WebRTC-based peer-to-peer collaboration with sub-100ms latency for drawing, cursors, and whiteboard state sync.

## User Stories

- **US-010**: As a team member, I want to see others' cursors so I know where they're working
- **US-011**: As a presenter, I want a laser pointer (Shift+Click) to highlight areas temporarily
- **US-012**: As a user, I want to see drawing actions from others in real-time (<100ms)
- **US-013**: As a late joiner, I want to receive the full whiteboard state automatically
- **US-014**: As a user, I want undo/redo to work per-peer without conflicts

## Requirements

### Functional Requirements

#### P2P Architecture (P0)
- [x] WebSocket signaling for peer discovery
- [x] WebRTC data channels for drawing messages
- [x] ICE candidate exchange via STUN servers
- [x] Automatic reconnection on connection failure

#### Cursor Tracking (P0)
- [x] Broadcast cursor position at 60fps (throttled to 16ms)
- [x] Render peer cursors with unique colors per peer
- [x] Show peer ID label next to cursor
- [x] Hide cursor when mouse leaves canvas

#### State Synchronization (P0)
- [x] Initial state request on join
- [x] Merge peer histories with timestamp-based conflict resolution
- [x] Never overwrite local peer's own history
- [x] Broadcast undo/redo pointer updates

#### Laser Pointer (P1)
- [x] Shift+Click activates laser at cursor position
- [x] Auto-hide after 2.5 seconds
- [x] Visual: 3-ring design (outer glow, middle ring, inner dot)
- [x] Broadcast laser position to all peers

### Non-Functional Requirements

#### Performance (P0)
- Drawing sync: <100ms P2P latency (avg)
- Cursor updates: 60fps (16ms throttle)
- Initial state sync: <500ms for 1000 shapes

#### Reliability (P0)
- Handle peer disconnections gracefully
- Recover from ICE connection failures
- Prevent duplicate shapes from sync race conditions

#### Security (P1)
- WebRTC encryption (DTLS/SRTP)
- No server-side shape storage
- Peer verification via signaling server

## Technical Design

### WebRTC Architecture

```
┌─────────────┐                  ┌─────────────┐
│   Peer A    │                  │   Peer B    │
│             │                  │             │
│  ┌────────┐ │                  │ ┌────────┐  │
│  │ Canvas │ │                  │ │ Canvas │  │
│  └───┬────┘ │                  │ └───┬────┘  │
│      │      │                  │     │       │
│  ┌───▼────┐ │                  │ ┌───▼────┐  │
│  │Whitebrd│ │                  │ │Whitebrd│  │
│  │Context │ │                  │ │Context │  │
│  └───┬────┘ │                  │ └───┬────┘  │
│      │      │                  │     │       │
│  ┌───▼────┐ │   Data Channel   │ ┌───▼────┐  │
│  │ WebRTC │◄┼─────────────────►│ │ WebRTC │  │
│  │Manager │ │  (encrypted P2P) │ │Manager │  │
│  └───┬────┘ │                  │ └───┬────┘  │
│      │      │                  │     │       │
│      │      │   ┌──────────┐   │     │       │
│      └──────┼──►│Signaling │◄──┼─────┘       │
│             │   │  Server  │   │             │
└─────────────┘   └──────────┘   └─────────────┘
                   (WebSocket)
```

### Message Types

```typescript
export enum WhiteboardMessageType {
  DRAW = 'draw',
  UNDO_REDO_POINTER_UPDATE = 'undo-redo-pointer-update',
  INITIAL_STATE = 'initial-state',
  REQUEST_INITIAL_STATE = 'request-initial-state',
  CURSOR_MOVE = 'cursor-move',
  LASER_POINTER = 'laser-pointer',
  REACTION = 'reaction',
  // ... video/audio messages
}
```

### State Merge Algorithm

```typescript
// Intelligent merge based on timestamps
if (receivedNewestTimestamp > existingNewestTimestamp) {
  // Peer has newer data, replace
  newPeerHistories.set(pId, history);
} else if (history.lines.length > existingHistory.lines.length) {
  // Same timestamp but more shapes, likely append
  newPeerHistories.set(pId, history);
}
// Otherwise keep existing
```

## Success Metrics

- P2P latency: Avg <100ms, P95 <200ms
- Cursor smoothness: 60fps (no visible lag)
- State sync success rate: >99% on join
- Zero shape duplication in production

## Out of Scope

- ❌ Server-side shape storage
- ❌ TURN server for complex NATs (STUN only)
- ❌ Conflict-free replicated data types (CRDTs)
```

#### `.speckit/specs/03-video-audio-screen-share.md`

```markdown
# Feature Spec: Video/Audio Calls & Screen Sharing

## Overview
Integrated video conferencing and screen sharing via WebRTC media streams.

## User Stories

- **US-020**: As a presenter, I want to share my screen so participants can see my slides
- **US-021**: As a teacher, I want video/audio call to discuss with students while drawing
- **US-022**: As a user, I want to mute/unmute my mic during calls
- **US-023**: As a user, I want to accept/reject incoming calls

## Requirements

### Functional Requirements

#### Video/Audio Calls (P1)
- [x] Request call (broadcast to all peers)
- [x] Accept/Reject incoming calls (notification UI)
- [x] Toggle audio on/off during call
- [x] Toggle video on/off during call
- [x] End call (cleanup streams)
- [x] Video grid layout (responsive 1-4 participants)

#### Screen Sharing (P1)
- [x] Start screen share (getDisplayMedia)
- [x] Broadcast screen via WebRTC tracks
- [x] Auto-stop when user ends sharing
- [x] Viewer overlay (close button)
- [x] Detect screen share vs camera (displaySurface check)

### Non-Functional Requirements

#### Quality (P1)
- Video: 640x480 default resolution
- Audio: Echo cancellation, noise suppression, auto-gain
- Screen share: 1080p if available

#### UX (P1)
- Call notification dismisses after 30s if no response
- Video tiles scale responsively
- Local video is muted (no echo)
- Clear visual indicators (🎤 muted, 📷 video off)

## Technical Design

### Components

1. **VideoGrid.tsx**
   - Responsive CSS grid (1-4 tiles)
   - Renders local + peer videos

2. **CallNotification.tsx**
   - Modal overlay with Accept/Reject buttons
   - Shows caller's peerId and call type (video/audio)

3. **useVideoAudio.ts**
   - State: localStream, peerStreams, isAudioEnabled, isVideoEnabled
   - Actions: requestCall, acceptCall, rejectCall, toggleAudio, toggleVideo

4. **useScreenShare.ts**
   - State: isSharing, peerScreens (Map)
   - Actions: startScreenShare, stopScreenShare
   - Handlers: handleScreenShareStart/Stop

### Signaling Flow

```
Caller:
1. Broadcast { type: CALL_REQUEST, from: peerId, hasVideo, hasAudio }
2. Start local stream (getUserMedia)
3. Add tracks to all peer connections

Callee:
1. Receive CALL_REQUEST → Show CallNotification
2. If Accept:
   a. Broadcast { type: CALL_ACCEPT, from: peerId }
   b. Start local stream
   c. Add tracks to peer connections
3. If Reject:
   - Broadcast { type: CALL_REJECT } (optional)

Both:
- Receive tracks via RTCPeerConnection.ontrack
- Render in VideoGrid
```

## Success Metrics

- Call setup time: <3 seconds
- Audio quality: No echo, clear voice
- Screen share FPS: >15fps (smooth enough)

## Out of Scope

- ❌ Recording calls
- ❌ Background blur/virtual backgrounds
- ❌ Breakout rooms
```

---

### Paso 3: Crear Technical Plans

#### `.speckit/plans/architecture-v1.md`

```markdown
# Implementation Plan: WebRTC Whiteboard Architecture V1

## Overview
Monorepo architecture with P2P-first design, signaling server for discovery, and React frontend.

## Tech Stack

### Frontend
- **Framework**: React 18 + TypeScript
- **Build**: Vite (fast HMR, optimized builds)
- **Canvas**: Konva.js + react-konva
- **State**: React Context API (WebRTCContext, WhiteboardContext)
- **Styling**: CSS custom properties (theming)
- **Testing**: Vitest (unit), React Testing Library

### Backend
- **Runtime**: Node.js 18+
- **Server**: Express (HTTP) + ws (WebSocket)
- **Signaling**: Custom WebSocket protocol
- **File Upload**: Multer (multipart/form-data)
- **Testing**: Jest

### Shared
- **Types**: TypeScript interfaces/enums
- **Package Manager**: pnpm (monorepo workspaces)

### Infrastructure
- **WebRTC**: Native browser APIs (RTCPeerConnection, RTCDataChannel)
- **STUN**: Google STUN servers (stun.l.google.com:19302)
- **CI/CD**: GitHub Actions (future)

## Architecture Diagram

```
┌──────────────────────────────────────────────────────────┐
│                    Monorepo Root                         │
│  ┌────────────┐  ┌────────────┐  ┌─────────────────┐   │
│  │  shared/   │  │ frontend/  │  │   backend/      │   │
│  │            │  │            │  │                 │   │
│  │  Types &   │──┤  React App │  │  Signaling      │   │
│  │  Enums     │  │  + Konva   │  │  Server (WS)    │   │
│  └────────────┘  └─────┬──────┘  └────────┬────────┘   │
│                        │                  │             │
└────────────────────────┼──────────────────┼─────────────┘
                         │                  │
                         │  WebSocket       │
                         │  (signaling)     │
                         ▼                  ▼
                    ┌─────────────────────────┐
                    │   Signaling Server      │
                    │   (Peer Discovery)      │
                    └─────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          │                   │                   │
     ┌────▼────┐         ┌────▼────┐         ┌───▼─────┐
     │ Peer A  │◄────────►│ Peer B  │◄────────►│ Peer C  │
     │         │  WebRTC  │         │  WebRTC  │         │
     │ (P2P)   │  Data    │ (P2P)   │  Data    │ (P2P)   │
     └─────────┘  Channel └─────────┘  Channel └─────────┘
```

## Data Models

### Core Types

```typescript
// Drawing
export enum DrawingTool { PEN, ERASER, LINE, ... }
export enum BrushShape { ROUND, SQUARE, FLAT }
export interface Shape { id, type, style, createdBy, createdAt, ... }

// WebRTC Messages
export enum WhiteboardMessageType { DRAW, CURSOR_MOVE, ... }
export type WhiteboardMessage = DrawMessage | CursorMoveMessage | ...

// History
export interface PeerHistory {
  lines: Shape[];
  pointer: number; // For undo/redo
}
```

## Component Hierarchy

```
AppWithProviders
└── WebRTCProvider (networking)
    └── WhiteboardProvider (drawing state)
        └── AppContent
            ├── Toolbar
            │   ├── BrushSettings (contextual)
            │   └── AdvancedColorPicker
            ├── Whiteboard (Konva Stage)
            ├── VideoGrid
            ├── FileSharing
            ├── ZoomControls
            ├── ThemeSwitcher
            └── ReactionPicker
```

## Security Considerations

### Current (V1)
- ✅ WebRTC encryption (DTLS for data, SRTP for media)
- ✅ No server-side shape storage (privacy)
- ✅ Client-side only localStorage (brushShape, theme)

### Missing (V2)
- ❌ Authentication (anyone with link can join)
- ❌ Authorization (no room ownership)
- ❌ Rate limiting (DoS prevention)
- ❌ Input validation on shapes (malicious payloads)
- ❌ CSP headers (XSS mitigation)
- ❌ HTTPS enforcement (dev uses HTTP)

## Testing Strategy

### Unit Tests
- ✅ Hooks: useCursors, useWebRTC, useZoomPan
- ✅ Services: WebRTCManager, SignalingClient
- ✅ Components: Toolbar, BrushSettings
- **Coverage**: 70%+ (current)

### Integration Tests
- ❌ E2E with Playwright (future)
- ❌ WebRTC in test environment (complex)

### Manual QA
- ✅ 2-peer drawing sync
- ✅ Video call quality
- ✅ File transfer reliability

## Deployment

### Development
```bash
pnpm dev  # Starts backend (3001) + frontend (5173)
```

### Production (Future)
- Build: `pnpm build`
- Serve: Static frontend + Express backend
- Env: Docker container or VM
```

---

### Paso 4: Crear Task Lists

#### `.speckit/tasks/brush-settings-implementation.md`

```markdown
# Task List: Brush Settings Feature

## Epic: Advanced Brush Customization

### Task 1: Add BrushShape enum to shared types
**Priority**: High
**Estimated Effort**: Small (30 min)
**Dependencies**: None
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] BrushShape enum exported from @whiteboard/shared
- [x] Values: ROUND, SQUARE, FLAT
- [x] TypeScript compilation succeeds

**Implementation**:
```typescript
// packages/shared/src/types/whiteboard.ts
export enum BrushShape {
  ROUND = 'round',
  SQUARE = 'square',
  FLAT = 'flat',
}
```

---

### Task 2: Extend DrawingStyle interface
**Priority**: High
**Estimated Effort**: Small (15 min)
**Dependencies**: Task 1
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] DrawingStyle has optional brushShape?: BrushShape
- [x] Backward compatible (optional field)

---

### Task 3: Add brushShape state to WhiteboardContext
**Priority**: High
**Estimated Effort**: Medium (1 hour)
**Dependencies**: Task 1
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] useState with localStorage persistence
- [x] Default value: BrushShape.ROUND
- [x] Exported in context value
- [x] Tests updated

---

### Task 4: Create BrushSettings component
**Priority**: High
**Estimated Effort**: Large (2 hours)
**Dependencies**: Task 1, Task 3
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] Slider: input type="range" min=1 max=50
- [x] 3 shape buttons with icons (●, ■, ▬)
- [x] Real-time preview dot
- [x] CSS matches Toolbar aesthetics

**Files**:
- `BrushSettings.tsx`
- `BrushSettings.css`

---

### Task 5: Integrate BrushSettings in Toolbar
**Priority**: High
**Estimated Effort**: Medium (1 hour)
**Dependencies**: Task 4
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] Appears below tool buttons (contextual)
- [x] Only visible for BRUSH_TOOLS array
- [x] Receives brushShape, onBrushShapeChange props

---

### Task 6: Apply brush shapes in Whiteboard rendering
**Priority**: High
**Estimated Effort**: Large (2-3 hours)
**Dependencies**: All above
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] PEN/ERASER: lineCap, lineJoin based on shape
- [x] MARKER: Respects shape with 3x multiplier for FLAT
- [x] CALLIGRAPHY: Defaults to FLAT, configurable
- [x] Fallback to ROUND for old shapes without brushShape

**Implementation**:
```typescript
const shapeBrush = shape.style.brushShape || BrushShape.ROUND;
const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
// ... etc
```

---

### Task 7: Update tests
**Priority**: Medium
**Estimated Effort**: Medium (1 hour)
**Dependencies**: All above
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] Toolbar.test.tsx includes brushShape prop
- [x] WhiteboardContext tests updated
- [x] All tests pass (pnpm test)

---

### Task 8: Update documentation
**Priority**: Low
**Estimated Effort**: Medium (1 hour)
**Dependencies**: All above
**Status**: ✅ Completed

**Acceptance Criteria**:
- [x] README.md includes brush shapes
- [x] ARCHITECTURE.md explains rendering
- [x] Screenshots updated (future)

---

## Summary

**Total Tasks**: 8
**Completed**: 8
**In Progress**: 0
**Blocked**: 0

**Estimated Total Effort**: 9-10 hours
**Actual Effort**: ~10 hours (estimate accurate)
```

---

## Versionado y Nuevas Funcionalidades

### Estrategia de Versionado

Usa **Semantic Versioning** para las specs:

```
specs/
├── 01-drawing-tools.v1.0.md    # Estado actual
├── 01-drawing-tools.v1.1.md    # Con mejora X
├── 01-drawing-tools.v2.0.md    # Breaking change Y
└── 01-drawing-tools.latest.md  # Symlink → v2.0
```

### Proceso de Nueva Feature

1. **Spec nueva versión**:
```bash
cp .speckit/specs/01-drawing-tools.md .speckit/specs/01-drawing-tools.v2.md
# Editar v2.md con nuevos requisitos
```

2. **Plan de implementación**:
```bash
# Crear plan específico
.speckit/plans/selection-tool-v2.md
```

3. **Tasks desglozadas**:
```bash
.speckit/tasks/selection-tool-tasks.md
```

4. **Ejecutar con Claude Code**:
```
/speckit.implement selection-tool
```

---

## Funcionalidad Faltante Crítica

### 1. Seguridad (CRÍTICO)

#### A. Autenticación y Autorización

**Spec**: `.speckit/specs/security-auth.v1.md`

```markdown
## Requirements

### Room Ownership (P0)
- [ ] First joiner becomes "owner"
- [ ] Owner can kick participants
- [ ] Owner can lock room (no new joins)
- [ ] Transfer ownership

### Optional Password Protection (P1)
- [ ] Room creator sets password
- [ ] Joiners enter password to access
- [ ] Password stored hashed (bcrypt)

### Peer Verification (P1)
- [ ] Signaling server assigns JWT tokens
- [ ] Peers verify tokens before accepting WebRTC
- [ ] Revoke tokens on kick
```

**Plan**:
```markdown
## Implementation

1. Backend:
   - Add `rooms` table (SQLite/PostgreSQL)
   - Store: roomId, ownerId, password_hash, created_at
   - JWT signing on join (secret from env)

2. Frontend:
   - Password input modal on join
   - Store JWT in sessionStorage
   - Include JWT in WebRTC offer messages
   - Verify JWT before setRemoteDescription

3. Middleware:
   - Express middleware to verify JWT
   - WebSocket auth on connection
```

---

#### B. Input Validation & Sanitization

**Spec**: `.speckit/specs/security-validation.v1.md`

```markdown
## Requirements

### Shape Validation (P0)
- [ ] Validate shape type is enum member
- [ ] Validate lineWidth: 1-100 (prevent DoS)
- [ ] Validate points array length: max 10000
- [ ] Sanitize text content (prevent XSS)

### Message Rate Limiting (P0)
- [ ] Max 60 messages/second per peer
- [ ] Disconnect spammy peers
- [ ] Exponential backoff on violations

### File Upload Validation (P0)
- [ ] Validate MIME type (whitelist)
- [ ] Max file size: 10MB
- [ ] Scan for malware (ClamAV)
```

**Plan**:
```typescript
// Validation utilities
export function validateShape(shape: Shape): boolean {
  if (!Object.values(DrawingTool).includes(shape.type)) {
    throw new Error('Invalid shape type');
  }
  if (shape.style.lineWidth < 1 || shape.style.lineWidth > 100) {
    throw new Error('Invalid lineWidth');
  }
  if (shape.type === DrawingTool.PEN && shape.points.length > 20000) {
    throw new Error('Points array too large');
  }
  if (shape.type === DrawingTool.TEXT) {
    shape.text = sanitizeHtml(shape.text); // DOMPurify
  }
  return true;
}

// Rate limiter
class PeerRateLimiter {
  private counts = new Map<string, number>();
  private windows = new Map<string, number>();

  isAllowed(peerId: string, limit: number = 60): boolean {
    const now = Date.now();
    const windowStart = this.windows.get(peerId) || now;
    
    if (now - windowStart > 1000) {
      this.counts.set(peerId, 0);
      this.windows.set(peerId, now);
    }

    const count = this.counts.get(peerId) || 0;
    if (count >= limit) {
      return false;
    }

    this.counts.set(peerId, count + 1);
    return true;
  }
}
```

---

#### C. Content Security Policy (CSP)

**Spec**: `.speckit/specs/security-csp.v1.md`

```markdown
## Requirements

### HTTP Headers (P0)
- [ ] Content-Security-Policy header
- [ ] X-Frame-Options: DENY
- [ ] X-Content-Type-Options: nosniff
- [ ] Referrer-Policy: no-referrer

### CSP Directives
- [ ] default-src 'self'
- [ ] script-src 'self' (no inline scripts)
- [ ] style-src 'self' 'unsafe-inline' (for CSS-in-JS)
- [ ] img-src 'self' data: blob:
- [ ] connect-src 'self' wss://signaling-server
- [ ] media-src 'self' blob:
```

**Plan**:
```typescript
// Express middleware
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; " +
    "connect-src 'self' wss://localhost:3001; " +
    "media-src 'self' blob:;"
  );
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
```

---

### 2. Accesibilidad (IMPORTANTE)

**Spec**: `.speckit/specs/accessibility-wcag.v1.md`

```markdown
## Requirements

### WCAG 2.1 AA Compliance (Target)

#### Keyboard Navigation (P0)
- [ ] All tools accessible via keyboard only
- [ ] Tab order logical (Toolbar → Canvas → Controls)
- [ ] Focus indicators visible (2px outline)
- [ ] Escape closes modals/pickers

#### Screen Reader Support (P0)
- [ ] ARIA labels on all buttons
- [ ] ARIA live regions for peer join/leave
- [ ] Alt text for tool icons
- [ ] Landmark roles (main, aside, header)

#### Color Contrast (P0)
- [ ] 4.5:1 ratio for text (AA standard)
- [ ] 3:1 ratio for UI components
- [ ] Color not sole indicator (use icons + color)

#### Focus Management (P1)
- [ ] Focus traps in modals
- [ ] Autofocus on important actions
- [ ] Focus restoration on modal close
```

**Plan**:
```tsx
// Example: Accessible Toolbar button
<button
  onClick={() => onToolChange(DrawingTool.PEN)}
  className="tool-btn"
  aria-label="Pen tool (P)"
  aria-pressed={selectedTool === DrawingTool.PEN}
  title="Pen tool - Press P"
>
  <span aria-hidden="true">✏️</span>
  <span className="tool-label">Pen</span>
</button>

// ARIA live region for notifications
<div
  role="status"
  aria-live="polite"
  aria-atomic="true"
  className="sr-only"
>
  {peerJoinMessage && `${peerJoinMessage} joined the room`}
</div>
```

---

### 3. Testing (IMPORTANTE)

**Spec**: `.speckit/specs/testing-strategy.v1.md`

```markdown
## Requirements

### E2E Tests (P0)
- [ ] Playwright setup
- [ ] Test: 2 peers can draw and see each other's shapes
- [ ] Test: Video call connects successfully
- [ ] Test: File transfer works
- [ ] Test: Undo/redo syncs correctly

### Visual Regression (P1)
- [ ] Percy or Chromatic integration
- [ ] Screenshot diffs for UI changes
- [ ] Toolbar, ColorPicker, VideoGrid

### Performance Tests (P1)
- [ ] Lighthouse CI (<100ms FCP, >90 score)
- [ ] 1000 shapes rendering at 60fps
- [ ] Memory leak detection (heap snapshots)
```

**Plan**:
```typescript
// Playwright E2E test example
test('Two peers can draw collaboratively', async ({ page, context }) => {
  // Peer 1: Create room
  await page.goto('http://localhost:5173');
  const roomUrl = await page.url();
  
  // Peer 2: Join same room
  const page2 = await context.newPage();
  await page2.goto(roomUrl);
  
  // Peer 1 draws
  await page.click('[aria-label="Pen tool"]');
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(200, 200);
  await page.mouse.up();
  
  // Peer 2 sees the drawing (wait for sync)
  await page2.waitForTimeout(200); // P2P latency
  const canvas2 = await page2.locator('canvas');
  const screenshot = await canvas2.screenshot();
  expect(screenshot).toMatchSnapshot('peer2-sees-line.png');
});
```

---

### 4. Persistencia Opcional (NICE-TO-HAVE)

**Spec**: `.speckit/specs/persistence-db.v1.md`

```markdown
## Requirements

### Optional Whiteboard Saving (P2)
- [ ] "Save to Cloud" button (opt-in)
- [ ] POST /api/whiteboards with shapes JSON
- [ ] Generate shareable link (UUID)
- [ ] Load from link: GET /api/whiteboards/:id

### Database
- [ ] PostgreSQL or MongoDB
- [ ] Schema: id, shapes (JSONB), created_at, updated_at
- [ ] Index on id (UUID)

### Privacy
- [ ] User-controlled (not automatic)
- [ ] Delete endpoint: DELETE /api/whiteboards/:id
- [ ] TTL: Auto-delete after 30 days
```

---

### 5. Performance Optimizations (NICE-TO-HAVE)

**Spec**: `.speckit/specs/performance-v2.md`

```markdown
## Requirements

### Virtualization (P2)
- [ ] Render only visible shapes in viewport
- [ ] Cull off-screen shapes (10000+ shapes case)
- [ ] Use Konva caching for static shapes

### Web Workers (P2)
- [ ] Offload shape serialization to worker
- [ ] CRDT merge logic in worker
- [ ] Keep main thread at 60fps

### IndexedDB (P2)
- [ ] Persist shapes locally (offline mode)
- [ ] Sync with P2P when online
- [ ] Quota management (50MB limit)
```

---

## Roadmap de Implementación

### Fase 1: Seguridad Crítica (2-3 semanas)
**Prioridad**: P0 - CRÍTICO

```
Week 1: Authentication & Authorization
├─ Task 1: Room ownership model (backend)
├─ Task 2: JWT authentication (signaling)
├─ Task 3: Password protection (optional)
└─ Task 4: Frontend auth UI

Week 2: Input Validation & Rate Limiting
├─ Task 5: Shape validation utilities
├─ Task 6: Rate limiter implementation
├─ Task 7: File upload security
└─ Task 8: Integration tests

Week 3: CSP & Headers
├─ Task 9: CSP headers middleware
├─ Task 10: HTTPS enforcement (prod)
├─ Task 11: Security audit (manual)
└─ Task 12: Penetration testing (external)
```

### Fase 2: Accesibilidad (1-2 semanas)
**Prioridad**: P1 - IMPORTANTE

```
Week 4: Keyboard & ARIA
├─ Task 1: Keyboard navigation (all tools)
├─ Task 2: ARIA labels & roles
├─ Task 3: Focus indicators
└─ Task 4: Screen reader testing (NVDA/JAWS)

Week 5: Color Contrast & Focus Management
├─ Task 5: Contrast audit (axe DevTools)
├─ Task 6: Theme adjustments (dark/light)
├─ Task 7: Focus traps in modals
└─ Task 8: WCAG 2.1 AA certification prep
```

### Fase 3: Testing Robusto (1 semana)
**Prioridad**: P1 - IMPORTANTE

```
Week 6: E2E & Performance
├─ Task 1: Playwright setup + 10 core tests
├─ Task 2: Visual regression (Percy)
├─ Task 3: Lighthouse CI integration
└─ Task 4: Performance budgets (bundle size)
```

### Fase 4: Features Opcionales (2+ semanas)
**Prioridad**: P2 - NICE-TO-HAVE

```
Week 7+: Persistencia, Virtualization, etc.
├─ Optional persistence (DB integration)
├─ Performance optimizations (Web Workers)
├─ Mobile responsive UI
└─ Advanced features (selection tool, layers)
```

---

## Comandos Spec Kit Sugeridos

### Para Claude Code

```bash
# 1. Revisar constitution actual
/speckit.review constitution

# 2. Crear spec para nueva feature
/speckit.specify "Selection tool to move/resize shapes"

# 3. Planificar implementación
/speckit.plan "Selection tool with bounding box"

# 4. Desglosar en tasks
/speckit.tasks "Selection tool"

# 5. Implementar
/speckit.implement selection-tool

# 6. Validar calidad
/speckit.checklist "Selection tool QA"
```

---

## Próximos Pasos Inmediatos

1. **Instalar Spec Kit** (5 min)
   ```bash
   pnpm add -g @github/spec-kit
   speckit init --agent claude
   ```

2. **Crear Constitution** (30 min)
   ```bash
   # Copiar el contenido de esta guía
   cp SPEC-KIT-GUIDE.md .speckit/constitution.md
   ```

3. **Documentar Estado Actual** (2 horas)
   ```bash
   # Crear las 3 specs principales
   - drawing-tools.md
   - realtime-collaboration.md
   - video-audio.md
   ```

4. **Plan de Seguridad** (1 día)
   ```bash
   # Priorizar tasks de Fase 1
   /speckit.tasks "Authentication and authorization"
   ```

5. **Ejecutar Tasks** (2-3 semanas)
   ```bash
   # Implementar con Claude Code
   /speckit.implement auth-security
   ```

---

## Recursos Adicionales

- **GitHub Spec Kit Repo**: https://github.com/github/spec-kit
- **Spec-Driven Development Guide**: https://github.com/github/spec-kit/blob/main/spec-driven.md
- **Official Blog**: https://github.blog/ai-and-ml/generative-ai/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/
- **Microsoft Developer Guide**: https://developer.microsoft.com/blog/spec-driven-development-spec-kit

**Notas**:
- Spec Kit está en desarrollo activo (v0.0.30+)
- El CLI se actualiza frecuentemente
- Compatible con Claude, Copilot, Cursor, Gemini, y otros agents

---

**Fin de la Guía** 🎯

¿Listo para empezar con spec-first development y mejorar la calidad del proyecto!
