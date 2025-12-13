# WebRTC Whiteboard - Project Constitution

**Version**: 1.0
**Last Updated**: 2024-12-13
**Status**: Active

---

## Project Vision

Create a **real-time collaborative whiteboard** for LAN environments that prioritizes:
- **Direct P2P communication** (low latency, no server bottleneck)
- **Privacy** (no cloud storage, data stays between peers)
- **Rich drawing tools** (professional-grade UX comparable to commercial tools)
- **Multi-modal collaboration** (draw, video call, screen share, file transfer)

### Target Users
- **Small teams** working in the same network (office, home, classroom)
- **Educators** conducting interactive lessons
- **Remote workers** in video calls needing visual collaboration
- **Designers** sketching ideas collaboratively

---

## Guiding Principles

### 1. Privacy First
- All drawing data transmitted P2P via WebRTC data channels
- Backend server only for signaling (WebSocket offer/answer/ICE)
- No persistence by default (optional in future)
- No analytics, no tracking, no telemetry

### 2. Performance
- **Target latency**: <100ms for drawing actions between peers
- **Efficient rendering**: Konva.js canvas library for smooth 60fps
- **Minimal bandwidth**: Binary encoding for shapes when possible
- **Scalable**: Support 2-10 simultaneous peers per room

### 3. Simplicity
- **No authentication required** (room-based access via URL)
- **Zero setup**: Join via shared link
- **Intuitive UI**: Toolbar with standard tool metaphors (pen, eraser, shapes)
- **Progressive enhancement**: Advanced features don't clutter basic use

### 4. Openness
- **Open source**: MIT or Creative Commons license
- **Transparent**: All code visible and auditable
- **Standard protocols**: WebRTC, WebSocket, standard web technologies
- **Extensible**: Clean architecture for future enhancements

### 5. Professional UX
- **Compete with commercial tools** (Miro, FigJam) in usability
- **Keyboard shortcuts**: Power users can work efficiently
- **Customization**: Brush shapes, colors, sizes, fonts
- **Accessibility**: WCAG 2.1 AA compliance (target)

---

## Non-Goals

What this project explicitly does NOT aim to do:

- ❌ **Cloud storage/persistence**: Not a document management system
- ❌ **Large-scale deployment**: Optimized for LAN, not 1000+ user rooms
- ❌ **Mobile apps**: Web-first, responsive but not native mobile
- ❌ **Advanced vector editing**: Not competing with Illustrator/Figma
- ❌ **Monetization**: No premium tiers, no SaaS model

---

## Technical Philosophy

### Architecture Principles

1. **Monorepo**: Shared types between frontend/backend (TypeScript)
2. **React + Vite**: Modern, fast development experience
3. **TypeScript everywhere**: Type safety across the stack
4. **Context API**: Avoid Redux complexity, use built-in state management
5. **Konva.js**: Proven canvas library, don't reinvent rendering
6. **WebRTC native**: No third-party WebRTC SDKs (Twilio, Agora)

### Code Quality Standards

- **100% TypeScript**: No `any` types in production code
- **Testing**: Unit tests for services, integration tests for components
- **Linting**: ESLint + Prettier, enforce code style
- **Type checking**: Strict mode enabled
- **Documentation**: README, ARCHITECTURE.md, inline comments for complex logic

### Security Principles

- **Input validation**: All peer messages validated before processing
- **Rate limiting**: Prevent spam/DoS from malicious peers
- **Content Security Policy**: Prevent XSS attacks
- **No eval()**: Avoid dynamic code execution
- **Sanitize user input**: Text tool content, file names

---

## Success Metrics

### Functional Requirements
- ✅ 5+ drawing tools (pen, marker, spray, calligraphy, eraser)
- ✅ 4+ shape tools (rectangle, ellipse, line, filled variants)
- ✅ Text tool with customizable fonts
- ✅ Undo/redo with per-peer history
- ✅ Real-time cursor tracking
- ✅ Video/audio calls with multiple participants
- ✅ File sharing via WebRTC
- ✅ Export whiteboard as PNG

### Performance Metrics
- Drawing latency: <100ms peer-to-peer
- UI responsiveness: 60fps canvas rendering
- Time to first draw: <3s from page load
- Room join time: <2s after clicking link

### Quality Metrics
- TypeScript strict mode: 100% compliance
- Test coverage: >80% for services, >60% overall
- Zero linting errors
- Zero TypeScript errors
- Lighthouse score: >90 for performance, accessibility

---

## Roadmap Phases

### Phase 1: Core Drawing (COMPLETED)
- Basic pen/eraser tools
- Color picker
- Undo/redo
- WebRTC P2P sync

### Phase 2: Professional Tools (COMPLETED)
- Advanced brushes (marker, spray, calligraphy)
- Brush shapes (round, square, flat)
- Shape tools (rectangle, ellipse)
- Text tool with fonts
- Export as PNG

### Phase 3: Collaboration (COMPLETED)
- Cursor tracking
- Laser pointer
- Reactions (emoji)
- Video/audio calls
- Screen sharing
- File transfer

### Phase 4: Security & Accessibility (NEXT)
- Room ownership & access control
- Input validation & sanitization
- CSP headers
- WCAG 2.1 AA compliance
- Keyboard-only navigation
- Screen reader support

### Phase 5: Polish & Performance (FUTURE)
- E2E tests with Playwright
- Visual regression tests
- Performance monitoring
- Bundle size optimization
- Progressive Web App (PWA)

---

## Decision Log

### Key Technical Decisions

| Date | Decision | Rationale |
|------|----------|-----------|
| 2024-12 | Use Konva.js for canvas | Better performance than raw Canvas API, good TypeScript support |
| 2024-12 | Context API vs Redux | Simpler, fewer dependencies, sufficient for our state complexity |
| 2024-12 | Monorepo with pnpm | Share types easily, single `pnpm install`, faster than npm/yarn |
| 2024-12 | No authentication | Simplicity first, room URLs provide basic access control |
| 2024-12 | WebSocket signaling | Simple, widely supported, no need for TURN server in LAN |
| 2024-12 | CC BY-NC-SA 4.0 license | Open source, non-commercial use only |

### Rejected Alternatives

| Alternative | Why Rejected |
|-------------|--------------|
| Socket.io for all communication | WebRTC P2P more efficient for drawing data |
| Firebase for backend | Vendor lock-in, overkill for simple signaling |
| Redux for state | Too complex, Context API sufficient |
| Material-UI components | Custom UI faster, smaller bundle |
| MongoDB persistence | Out of scope, adds complexity |

---

## Versioning Strategy

- **Constitution**: Major versions (1.0, 2.0) for fundamental principle changes
- **Specs**: Semantic versioning (spec-01-v1.2.3.md)
- **Git tags**: v1.0.0 for releases
- **Changelog**: Keep CHANGELOG.md updated

---

## Contributing Guidelines

1. **Specs first**: New features require a spec file in `.speckit/specs/`
2. **Tests required**: No PR without tests for new functionality
3. **Type safety**: No `any` types, use strict TypeScript
4. **Code review**: All changes reviewed before merge
5. **Documentation**: Update README/ARCHITECTURE for user-facing changes

---

## Questions & Clarifications

### Common Questions

**Q: Why not use a library like Excalidraw?**
A: Educational project, full control over features, specific LAN/WebRTC focus.

**Q: Will there be a hosted version?**
A: Not planned. Users deploy their own instance.

**Q: Why no mobile app?**
A: Web-first approach, responsive design covers tablets. Native apps add maintenance burden.

**Q: Is this production-ready?**
A: Not yet. Phase 4 (security/accessibility) needed for production use.

---

**Last reviewed**: 2024-12-13
**Next review**: When starting Phase 4 implementation
