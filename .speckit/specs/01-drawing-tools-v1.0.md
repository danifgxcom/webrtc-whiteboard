# Spec 01: Drawing Tools System

**Version**: 1.0
**Status**: ✅ Implemented
**Priority**: P0 (Core Functionality)
**Created**: 2024-12-13 (Retroactive)
**Implemented**: 2024-12

---

## Overview

Implement a comprehensive set of drawing tools for the collaborative whiteboard, providing users with professional-grade brush options comparable to commercial digital art applications.

## Goals

- Provide 5+ distinct brush types with different visual characteristics
- Support customizable brush shapes (round, square, flat/chisel)
- Enable size adjustment (1-50px) with visual preview
- Ensure all brushes work smoothly at 60fps
- Sync all drawing actions in real-time to peers via WebRTC

## Non-Goals

- Vector-based drawing (this is raster/bitmap based)
- Pressure sensitivity (not supported in browser mouse events)
- Advanced blend modes (multiply, overlay, etc.)
- Animation/frame-by-frame tools

---

## Functional Requirements

### FR-01: Pen Tool
**Description**: Standard drawing tool for precise lines and sketching.

**Acceptance Criteria**:
- Draws smooth, continuous lines following mouse/touch movement
- Respects selected color and line width
- Supports all three brush shapes (round, square, flat)
- Lines are anti-aliased for smooth appearance

**Implementation Details**:
- Konva.Line with `tension: 0.5` for smoothing
- Brush shape determines `lineCap` and `lineJoin` properties
- Points collected every mousemove event, debounced if needed

### FR-02: Marker Tool
**Description**: Semi-transparent highlighter for emphasis.

**Acceptance Criteria**:
- 60% opacity (configurable via alpha in color)
- 1.5x wider than selected line width
- Round caps for smooth highlights
- Can layer multiple strokes for darker effect

**Implementation Details**:
- `globalAlpha: 0.6` or color with alpha channel
- `strokeWidth: lineWidth * 1.5`
- Always uses round lineCap/lineJoin

### FR-03: Spray/Airbrush Tool
**Description**: Creates particle-based spray effect.

**Acceptance Criteria**:
- Generates random dots within brush radius
- Density increases with slower mouse movement
- Deterministic randomness (same seed produces same pattern)
- No performance issues at 60fps

**Implementation Details**:
- On each mousemove, spawn 5-10 small circles
- Radius of scatter: lineWidth * 2
- Use seeded RNG for deterministic playback on peers
- Konva.Circle for each particle

### FR-04: Calligraphy Pen
**Description**: Angled pen simulating traditional calligraphy.

**Acceptance Criteria**:
- Defaults to flat/chisel brush shape
- Lower tension (0.3) for sharper angles
- Variable width effect (wider on downstrokes)
- Maintains consistent angle orientation

**Implementation Details**:
- `tension: 0.3` for more angular strokes
- Default `brushShape: FLAT`
- strokeWidth varies based on stroke direction (optional enhancement)

### FR-05: Eraser Tool
**Description**: Remove drawn content.

**Acceptance Criteria**:
- Cleanly removes strokes underneath
- Respects brush size and shape
- Works on own drawings and peer drawings
- Supports undo/redo

**Implementation Details**:
- Konva.Line with `globalCompositeOperation: 'destination-out'`
- Same shape system as drawing tools
- Eraser actions synced to peers as special shape type

### FR-06: Brush Shape Selector
**Description**: Choose between round, square, and flat brush tips.

**Acceptance Criteria**:
- 3 visible buttons with icons (●, ■, ▬)
- Appears contextually below selected brush tool
- Visual preview showing selected shape
- Preference saved to localStorage

**Shapes**:
1. **ROUND**:
   - `lineCap: 'round'`, `lineJoin: 'round'`
   - Smooth, organic strokes

2. **SQUARE**:
   - `lineCap: 'square'`, `lineJoin: 'miter'`
   - Sharp corners, technical drawing

3. **FLAT**:
   - `lineCap: 'square'`, `lineJoin: 'bevel'`
   - strokeWidth * 2.5-3x wider
   - Chisel/calligraphy effect

### FR-07: Size Slider
**Description**: Adjust brush size from 1-50px.

**Acceptance Criteria**:
- HTML range input with smooth sliding
- Real-time visual preview circle
- Current size displayed as number
- Preference saved to localStorage

**Implementation Details**:
- `<input type="range" min="1" max="50" />`
- Preview: CSS circle with width/height = lineWidth
- onChange handler updates context state

---

## Technical Specifications

### Data Structure

```typescript
export enum DrawingTool {
  PEN = 'pen',
  MARKER = 'marker',
  SPRAY = 'spray',
  CALLIGRAPHY = 'calligraphy',
  ERASER = 'eraser',
  // ... other tools
}

export enum BrushShape {
  ROUND = 'round',
  SQUARE = 'square',
  FLAT = 'flat',
}

export interface DrawingStyle {
  color: string;           // Hex color
  lineWidth: number;       // 1-50
  opacity: number;         // 0-1
  brushShape?: BrushShape; // Defaults to ROUND
}

export interface Shape {
  id: string;              // UUID
  type: DrawingTool;
  points: number[];        // [x1,y1, x2,y2, ...]
  style: DrawingStyle;
  peerId: string;
  timestamp: number;
}
```

### Rendering Logic

```typescript
function renderShape(shape: Shape, layer: Konva.Layer) {
  const brushShape = shape.style.brushShape || BrushShape.ROUND;

  let lineCap: 'round' | 'square' | 'butt';
  let lineJoin: 'round' | 'bevel' | 'miter';
  let strokeWidth: number;

  switch (brushShape) {
    case BrushShape.ROUND:
      lineCap = 'round';
      lineJoin = 'round';
      strokeWidth = shape.style.lineWidth;
      break;
    case BrushShape.SQUARE:
      lineCap = 'square';
      lineJoin = 'miter';
      strokeWidth = shape.style.lineWidth;
      break;
    case BrushShape.FLAT:
      lineCap = 'square';
      lineJoin = 'bevel';
      strokeWidth = shape.style.lineWidth * 2.5;
      break;
  }

  const line = new Konva.Line({
    points: shape.points,
    stroke: shape.style.color,
    strokeWidth,
    lineCap,
    lineJoin,
    tension: shape.type === DrawingTool.CALLIGRAPHY ? 0.3 : 0.5,
    globalCompositeOperation: shape.type === DrawingTool.ERASER ? 'destination-out' : 'source-over',
  });

  layer.add(line);
}
```

### State Management

- **Context**: `WhiteboardContext` stores `selectedTool`, `brushShape`, `lineWidth`
- **Persistence**: `localStorage.setItem('whiteboard-brush-shape', brushShape)`
- **Sync**: Tool changes are local-only, but drawings are synced via WebRTC

---

## UI/UX Requirements

### Toolbar Layout

```
Drawing Tools (collapsible section)
├── [✏️ Pen]
├── [🖍️ Marker]
├── [💨 Spray]
├── [🖋️ Calligraphy]
└── [🧹 Eraser]

Brush Settings (appears when brush tool selected)
├── Shape: [●] [■] [▬]
├── Size: [======o====] (slider)
└── Preview: [○] (visual preview circle)
```

### Visual Feedback

- **Active tool**: Highlighted button with border
- **Brush preview**: Shows size + shape in real-time
- **Cursor**: Custom cursor showing brush size (optional enhancement)

---

## Testing Requirements

### Unit Tests

```typescript
describe('BrushSettings', () => {
  it('should render shape selector when brush tool selected', () => {
    render(<BrushSettings lineWidth={10} brushShape={BrushShape.ROUND} />);
    expect(screen.getByTitle('Round')).toBeInTheDocument();
  });

  it('should highlight active brush shape', () => {
    render(<BrushSettings brushShape={BrushShape.SQUARE} />);
    expect(screen.getByTitle('Square')).toHaveClass('active');
  });

  it('should call onBrushShapeChange when shape button clicked', () => {
    const onChange = vi.fn();
    render(<BrushSettings onBrushShapeChange={onChange} />);
    fireEvent.click(screen.getByTitle('Flat'));
    expect(onChange).toHaveBeenCalledWith(BrushShape.FLAT);
  });
});
```

### Integration Tests

- Drawing with each tool produces visible output
- Changing brush shape affects subsequent strokes
- Size slider updates preview in real-time
- Eraser removes previously drawn content

### Performance Tests

- 60fps maintained while drawing with any tool
- No lag when switching between tools
- Spray tool doesn't freeze UI at high particle counts

---

## Accessibility

- All tool buttons have `title` attributes for tooltips
- Keyboard shortcuts for tool switching (P for pen, E for eraser, etc.)
- Size slider is keyboard-navigable (arrow keys)
- Sufficient color contrast on toolbar buttons

---

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Spray tool performance issues | Medium | High | Limit particle count, use requestAnimationFrame |
| Flat brush looks too wide | Low | Medium | Make multiplier configurable (2.5-3x) |
| Peer sync lag with complex strokes | Medium | Medium | Throttle point updates to 60fps max |
| Eraser doesn't work on peer drawings | Low | High | Test thoroughly, ensure composite operation syncs |

---

## Open Questions

- ❓ Should we add pressure sensitivity via Pointer Events API?
  - **Answer**: No, mouse users wouldn't benefit. Future enhancement.

- ❓ Maximum brush size - 50px enough?
  - **Answer**: Yes, larger sizes cause performance issues.

- ❓ Should eraser have separate size from brush?
  - **Answer**: No, unified size simpler. User can adjust as needed.

---

## Success Metrics

- ✅ 5 brush tools implemented
- ✅ 3 brush shapes working
- ✅ Size slider 1-50px
- ✅ 60fps during drawing
- ✅ <100ms sync latency to peers
- ✅ Zero crashes during tool switching
- ✅ LocalStorage persistence working

---

## Implementation Status

**Status**: ✅ Completed (December 2024)

**Components Created**:
- `BrushSettings.tsx` - UI for shape selector + size slider
- `BrushSettings.css` - Styling for brush settings panel
- Updated `Whiteboard.tsx` - Rendering logic for all brush types
- Updated `Toolbar.tsx` - Integration of BrushSettings component

**Files Modified**:
- `packages/shared/src/types/whiteboard.ts` - Added BrushShape enum
- `packages/frontend/src/contexts/WhiteboardContext.tsx` - Added brushShape state

**Tests**:
- ✅ Unit tests for BrushSettings component
- ✅ Integration tests for drawing with different shapes
- ✅ Manual testing on Chrome, Firefox, Safari

---

## Related Specs

- [02-shape-tools](./02-shape-tools-v1.0.md) - Rectangle, Ellipse, Line tools
- [03-realtime-collaboration](./03-realtime-collaboration-v1.0.md) - WebRTC sync
- [04-text-tool](./04-text-tool-v1.0.md) - Text input system

---

**Last Updated**: 2024-12-13
**Next Review**: Phase 4 (Security & Accessibility)
