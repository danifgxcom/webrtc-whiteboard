# WebRTC Whiteboard

A real-time collaborative whiteboard application built with WebRTC for peer-to-peer communication in LAN environments. Features comprehensive drawing tools, file sharing, video/audio calls, and advanced collaboration features.

## Features

### Drawing & Collaboration
- **Advanced Drawing Tools**:
  - Pen, Marker (semi-transparent), Spray/Airbrush, Calligraphy pen, Eraser
  - Customizable brush shapes (Round, Square, Flat/Chisel)
  - Size slider (1-50px) with real-time preview
  - Advanced color picker with custom colors and recent colors
- **Shape Tools**: Rectangle, Filled Rectangle, Ellipse, Filled Ellipse, Line
- **Text Tool**: Inline text editor with customizable fonts (Arial, Times New Roman, Courier New, Georgia, Verdana, Comic Sans MS)
- **Undo/Redo**: Full history with per-peer tracking
- **Export**: Save whiteboard as PNG image

### Real-time Collaboration
- **WebRTC P2P**: Direct peer-to-peer communication with low latency (perfect for LAN)
- **Room-based Sessions**: Multiple isolated whiteboard sessions
- **Cursor Tracking**: See other users' cursors in real-time with peer IDs
- **Laser Pointer**: Temporary presentation pointer (Shift+Click)
- **Reactions**: Send emoji reactions that float across the screen

### Communication
- **Video/Audio Calls**: Built-in video conferencing with multiple participants
- **File Sharing**: P2P file transfer via WebRTC data channels
- **Screen Sharing**: Share your screen with other participants

### UI/UX
- **Zoom & Pan**: Zoom in/out and pan around the canvas
- **Collapsible Sections**: Organize toolbar sections (Drawing Tools, Shapes, Color, History, Actions)
- **Dark/Light Theme**: Theme switcher for user preference
- **Keyboard Shortcuts**: Fast tool switching and actions
- **Contextual Controls**: Brush settings appear only when relevant tools are selected

### Code Quality
- **TypeScript**: Fully typed codebase for better developer experience
- **Testing**: Comprehensive unit tests with Vitest and Jest
- **Monorepo Architecture**: Clean separation of concerns with shared types
- **Context API**: Efficient state management with React Context

## Architecture

This project uses a monorepo structure with three packages:

```
packages/
├── shared/      # Shared TypeScript types and utilities
├── backend/     # WebRTC signaling server (Node.js + Express + WebSocket)
└── frontend/    # React + Vite whiteboard application
```

### Technology Stack

**Frontend:**
- React 18 + TypeScript
- Vite (build tool)
- Konva.js (canvas library)
- Vitest (testing)
- WebRTC (peer connections & data channels)
- React Context API (state management)

**Backend:**
- Node.js + TypeScript
- Express (HTTP server)
- ws (WebSocket library)
- Jest (testing)

**Shared:**
- TypeScript types and interfaces
- Shared enums and utilities

## Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0

## Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd webrtcidea
```

2. Install dependencies:
```bash
pnpm install
```

3. Build shared package:
```bash
cd packages/shared
pnpm build
cd ../..
```

## Development

### Run all packages in development mode:

```bash
pnpm dev
```

This will start:
- Backend signaling server on `http://localhost:3001`
- Frontend development server on `http://localhost:5173`

### Run packages individually:

**Backend:**
```bash
cd packages/backend
pnpm dev
```

**Frontend:**
```bash
cd packages/frontend
pnpm dev
```

## Testing

### Run all tests:

```bash
pnpm test
```

### Run tests for specific package:

```bash
# Shared package
cd packages/shared
pnpm test

# Backend
cd packages/backend
pnpm test

# Frontend
cd packages/frontend
pnpm test
```

### Test with coverage:

```bash
pnpm test:coverage
```

## Build

Build all packages for production:

```bash
pnpm build
```

## Usage

1. Start the backend server:
```bash
cd packages/backend
pnpm start
```

2. Start the frontend (in another terminal):
```bash
cd packages/frontend
pnpm dev
```

3. Open your browser and navigate to `http://localhost:5173`

4. Share the room link with others on your LAN to collaborate!

### Joining a Room

The application automatically creates a room when you first load it. To invite others:

1. Click the "📋 Copy Link" button in the header
2. Share the link with people on your LAN
3. They'll join the same whiteboard session

## Keyboard Shortcuts

- **Ctrl+Z / Cmd+Z**: Undo
- **Ctrl+Y / Cmd+Y**: Redo
- **Space**: Toggle pan mode
- **Shift+Click**: Laser pointer
- **+/-**: Zoom in/out
- **0**: Reset zoom
- **Escape**: Cancel text editing

## Project Structure

```
webrtcidea/
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── types/           # TypeScript type definitions
│   │   │   │   ├── signaling.ts
│   │   │   │   ├── whiteboard.ts (DrawingTool, BrushShape, etc.)
│   │   │   │   └── peer.ts
│   │   │   └── utils/           # Utility functions
│   │   └── package.json
│   │
│   ├── backend/
│   │   ├── src/
│   │   │   ├── config/          # Configuration
│   │   │   ├── services/        # Business logic
│   │   │   │   ├── room-manager.ts
│   │   │   │   └── signaling-service.ts
│   │   │   ├── app.ts           # Express app
│   │   │   └── server.ts        # Server entry point
│   │   └── package.json
│   │
│   └── frontend/
│       ├── src/
│       │   ├── components/      # React components
│       │   │   ├── Whiteboard.tsx
│       │   │   ├── Toolbar.tsx
│       │   │   ├── BrushSettings.tsx
│       │   │   ├── AdvancedColorPicker.tsx
│       │   │   ├── ConnectionStatus.tsx
│       │   │   ├── FileSharing.tsx
│       │   │   ├── VideoGrid.tsx
│       │   │   ├── ScreenShareViewer.tsx
│       │   │   ├── ZoomControls.tsx
│       │   │   ├── LaserPointerButton.tsx
│       │   │   ├── ThemeSwitcher.tsx
│       │   │   ├── ReactionPicker.tsx
│       │   │   └── CallNotification.tsx
│       │   ├── contexts/        # React Context providers
│       │   │   ├── WebRTCContext.tsx
│       │   │   └── WhiteboardContext.tsx
│       │   ├── hooks/           # Custom React hooks
│       │   │   ├── useSignaling.ts
│       │   │   ├── useWebRTC.ts
│       │   │   ├── useFileSharing.ts
│       │   │   ├── useCursors.ts
│       │   │   ├── useScreenShare.ts
│       │   │   ├── useZoomPan.ts
│       │   │   ├── useLaserPointer.ts
│       │   │   ├── useReactions.ts
│       │   │   ├── useVideoAudio.ts
│       │   │   ├── useKeyboardShortcuts.ts
│       │   │   └── useMessageRouter.ts
│       │   ├── services/        # Service layer
│       │   │   ├── signaling-client.ts
│       │   │   └── webrtc-manager.ts
│       │   ├── App.tsx          # Main app component
│       │   └── main.tsx         # Entry point
│       └── package.json
│
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.json
├── LICENSE
└── README.md
```

## Environment Variables

### Backend (.env)

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
LOG_LEVEL=info
```

### Frontend (.env)

```env
VITE_SIGNALING_SERVER_URL=ws://localhost:3001
```

## How It Works

1. **Signaling**: The backend WebSocket server handles signaling messages (offer/answer/ICE candidates) between peers
2. **WebRTC**: Once peers exchange signaling data, they establish direct P2P connections via WebRTC
3. **Data Channels**: Drawing actions, file transfers, and messages are sent through WebRTC data channels (not through the server)
4. **Canvas**: The frontend uses Konva.js to render the whiteboard and handle drawing interactions
5. **State Management**: React Context API manages whiteboard state, peer histories, and tool settings
6. **Persistence**: User preferences (brush shape, theme, collapsed sections) are saved to localStorage

## Drawing Tools Details

### Brush Tools (with Shape Customization)
- **Pen**: Standard drawing tool with customizable shape and size
- **Marker**: Semi-transparent (60% opacity) for highlighting, with wider stroke (1.5x)
- **Spray/Airbrush**: Creates particle effect with deterministic randomness
- **Calligraphy**: Angled pen effect with lower tension (0.3), defaults to flat shape
- **Eraser**: Uses destination-out composite operation to erase

### Brush Shapes
- **Round**: Smooth, rounded strokes (lineCap: round, lineJoin: round)
- **Square**: Sharp corners (lineCap: square, lineJoin: miter)
- **Flat/Chisel**: Wide, flat brush (lineCap: square, lineJoin: bevel, 2.5-3x wider)

### Shape Tools
- **Line**: Straight line with rounded caps
- **Rectangle**: Border-only rectangle
- **Filled Rectangle**: Solid filled rectangle
- **Ellipse**: Border-only ellipse
- **Filled Ellipse**: Solid filled ellipse

### Text Tool
- Inline editor with Ctrl+Enter to confirm, Escape to cancel
- Customizable font family
- Font size scales with line width (5x multiplier)
- Real-time preview with selected color

## Code Quality

### Linting

```bash
pnpm lint
```

### Type Checking

```bash
pnpm type-check
```

### Security

Check for vulnerabilities:
```bash
pnpm audit
```

## Future Enhancements

- [ ] Selection tool (move/resize/delete shapes)
- [ ] Layer system
- [ ] Persistent storage of whiteboard state (database)
- [ ] Image import/paste
- [ ] Collaborative shape editing
- [ ] More brush effects (watercolor, pencil, etc.)
- [ ] Custom color palettes
- [ ] Whiteboard templates

## License

Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)

This work is licensed under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License.

**You are free to:**
- Share — copy and redistribute the material in any medium or format
- Adapt — remix, transform, and build upon the material

**Under the following terms:**
- Attribution — You must give appropriate credit
- NonCommercial — You may not use the material for commercial purposes
- ShareAlike — If you remix, transform, or build upon the material, you must distribute your contributions under the same license

See the [LICENSE](LICENSE) file for details.

## Contributing

Contributions are welcome! Please ensure:
- All tests pass (`pnpm test`)
- Code is properly typed (TypeScript)
- No linting errors (`pnpm lint`)
- Type checking passes (`pnpm type-check`)
- Follow existing code style and patterns
- Add tests for new features
