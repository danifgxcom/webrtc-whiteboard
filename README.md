# WebRTC Whiteboard

A real-time collaborative whiteboard application built with WebRTC for peer-to-peer communication in LAN environments. This project features high-quality code, comprehensive testing, and efficient architecture.

## Features

- **Real-time Collaboration**: Multiple users can draw simultaneously on the same whiteboard
- **WebRTC P2P**: Direct peer-to-peer communication with low latency (perfect for LAN)
- **Drawing Tools**: Pen, eraser with customizable colors and line widths
- **Room-based Sessions**: Multiple isolated whiteboard sessions
- **TypeScript**: Fully typed codebase for better developer experience
- **Testing**: Unit tests with >70% coverage across all packages
- **Monorepo Architecture**: Clean separation of concerns with shared types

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
- WebRTC (peer connections)

**Backend:**
- Node.js + TypeScript
- Express (HTTP server)
- ws (WebSocket library)
- Jest (testing)

**Shared:**
- TypeScript types and interfaces
- Validation utilities
- ID generators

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

1. Click the "Copy Link" button in the header
2. Share the link with people on your LAN
3. They'll join the same whiteboard session

## Code Quality

### Linting

```bash
pnpm lint
```

### Formatting

```bash
pnpm format
```

### Type Checking

```bash
pnpm type-check
```

## Project Structure

```
webrtcidea/
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── types/           # TypeScript type definitions
│   │   │   │   ├── signaling.ts
│   │   │   │   ├── whiteboard.ts
│   │   │   │   └── peer.ts
│   │   │   └── utils/           # Utility functions
│   │   │       ├── validation.ts
│   │   │       └── id-generator.ts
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
│       │   │   └── ConnectionStatus.tsx
│       │   ├── hooks/           # Custom React hooks
│       │   │   ├── useSignaling.ts
│       │   │   └── useWebRTC.ts
│       │   ├── services/        # Service layer
│       │   │   ├── signaling-client.ts
│       │   │   └── webrtc-manager.ts
│       │   ├── config/          # Configuration
│       │   ├── App.tsx          # Main app component
│       │   └── main.tsx         # Entry point
│       └── package.json
│
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.json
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
3. **Data Channels**: Drawing actions are sent through WebRTC data channels (not through the server)
4. **Canvas**: The frontend uses Konva.js to render the whiteboard and handle drawing interactions

## Future Enhancements

- [ ] Shape tools (rectangle, circle, line)
- [ ] Text tool
- [ ] Undo/Redo functionality
- [ ] Clear canvas
- [ ] File sharing via WebRTC
- [ ] Cursor tracking (show other users' cursors)
- [ ] Voice/Video chat
- [ ] Save/Export whiteboard as image
- [ ] Persistent storage of whiteboard state

## License

MIT

## Contributing

Contributions are welcome! Please ensure:
- All tests pass (`pnpm test`)
- Code is properly formatted (`pnpm format`)
- No linting errors (`pnpm lint`)
- Type checking passes (`pnpm type-check`)
# webrtc-whiteboard
