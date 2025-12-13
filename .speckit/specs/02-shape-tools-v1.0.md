# Spec 02: Shape Tools

**Version**: 1.0
**Status**: ✅ Implemented
**Priority**: P0 (Core Functionality)
**Created**: 2024-12-13 (Retroactive)
**Implemented**: 2024-12

---

## Overview

Implement geometric shape tools (rectangle, ellipse, line) with both outline and filled variants, enabling users to create structured diagrams and technical drawings on the whiteboard.

## Goals

- Provide 4 shape tools: Rectangle, Ellipse, Line, and filled variants
- Click-and-drag interaction model for intuitive shape creation
- Real-time preview while dragging
- Shapes respect current color and line width settings
- Sync shape creation to all peers

## Non-Goals

- Freeform polygon tool (use pen tool instead)
- Shape rotation/transform after creation
- Advanced shape properties (gradients, shadows, patterns)
- Shape editing/selection tool (future spec)

---

## Functional Requirements

### FR-01: Line Tool
**Description**: Draw straight lines between two points.

**Acceptance Criteria**:
- Click to set start point, drag to set end point
- Preview line shown while dragging
- Released line becomes permanent
- Round caps for smooth endpoints
- Respects selected color and line width

**Interaction Flow**:
1. User clicks Line tool button
2. User clicks canvas (start point)
3. User drags to desired endpoint (preview updates)
4. User releases mouse (line finalized and synced)

**Implementation**:
```typescript
// On mousedown
const startPoint = { x: stage.getPointerPosition().x, y: stage.getPointerPosition().y };

// On mousemove (while dragging)
const endPoint = { x: stage.getPointerPosition().x, y: stage.getPointerPosition().y };
previewLine.points([startPoint.x, startPoint.y, endPoint.x, endPoint.y]);

// On mouseup
const finalShape: Shape = {
  id: uuidv4(),
  type: DrawingTool.LINE,
  points: [startPoint.x, startPoint.y, endPoint.x, endPoint.y],
  style: { color, lineWidth, opacity: 1 },
  peerId: localPeerId,
  timestamp: Date.now(),
};
```

### FR-02: Rectangle Tool (Outline)
**Description**: Draw rectangular borders.

**Acceptance Criteria**:
- Click-drag interaction (top-left to bottom-right)
- Preview shown while dragging
- Stroke only (no fill)
- Respects color and line width
- Can drag in any direction (handles negative width/height)

**Rendering**:
```typescript
new Konva.Rect({
  x: Math.min(startX, endX),
  y: Math.min(startY, endY),
  width: Math.abs(endX - startX),
  height: Math.abs(endY - startY),
  stroke: style.color,
  strokeWidth: style.lineWidth,
  fill: undefined,
});
```

### FR-03: Filled Rectangle Tool
**Description**: Draw solid filled rectangles.

**Acceptance Criteria**:
- Same interaction as outline rectangle
- Filled with selected color
- No border (or optional thin border)
- Can be used as highlight or background element

**Rendering**:
```typescript
new Konva.Rect({
  x: Math.min(startX, endX),
  y: Math.min(startY, endY),
  width: Math.abs(endX - startX),
  height: Math.abs(endY - startY),
  fill: style.color,
  stroke: undefined, // or same color with thin stroke
});
```

### FR-04: Ellipse Tool (Outline)
**Description**: Draw elliptical borders.

**Acceptance Criteria**:
- Click-drag from center or corner (configurable)
- Circular when width = height, oval otherwise
- Stroke only
- Smooth anti-aliased edges

**Rendering**:
```typescript
new Konva.Ellipse({
  x: (startX + endX) / 2,
  y: (startY + endY) / 2,
  radiusX: Math.abs(endX - startX) / 2,
  radiusY: Math.abs(endY - startY) / 2,
  stroke: style.color,
  strokeWidth: style.lineWidth,
  fill: undefined,
});
```

### FR-05: Filled Ellipse Tool
**Description**: Draw solid filled ellipses.

**Acceptance Criteria**:
- Same interaction as outline ellipse
- Filled with selected color
- Can create circles or ovals

**Rendering**:
```typescript
new Konva.Ellipse({
  x: (startX + endX) / 2,
  y: (startY + endY) / 2,
  radiusX: Math.abs(endX - startX) / 2,
  radiusY: Math.abs(endY - startY) / 2,
  fill: style.color,
  stroke: undefined,
});
```

---

## Technical Specifications

### DrawingTool Enum Extension

```typescript
export enum DrawingTool {
  // ... brush tools
  LINE = 'line',
  RECTANGLE = 'rectangle',
  RECTANGLE_FILLED = 'rectangle_filled',
  ELLIPSE = 'ellipse',
  ELLIPSE_FILLED = 'ellipse_filled',
}
```

### Shape Data Structure

```typescript
export interface Shape {
  id: string;
  type: DrawingTool;
  points: number[];  // [x1, y1, x2, y2] for line/rect/ellipse
  style: DrawingStyle;
  peerId: string;
  timestamp: number;
}
```

**Note**: Shapes use the same `points` array format:
- **Line**: `[startX, startY, endX, endY]`
- **Rectangle**: `[topLeftX, topLeftY, bottomRightX, bottomRightY]`
- **Ellipse**: `[boundingBoxX1, boundingBoxY1, boundingBoxX2, boundingBoxY2]`

### Rendering Logic

```typescript
function renderShape(shape: Shape, layer: Konva.Layer) {
  const [x1, y1, x2, y2] = shape.points;

  switch (shape.type) {
    case DrawingTool.LINE:
      layer.add(new Konva.Line({
        points: [x1, y1, x2, y2],
        stroke: shape.style.color,
        strokeWidth: shape.style.lineWidth,
        lineCap: 'round',
      }));
      break;

    case DrawingTool.RECTANGLE:
      layer.add(new Konva.Rect({
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
        stroke: shape.style.color,
        strokeWidth: shape.style.lineWidth,
      }));
      break;

    case DrawingTool.RECTANGLE_FILLED:
      layer.add(new Konva.Rect({
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
        fill: shape.style.color,
      }));
      break;

    case DrawingTool.ELLIPSE:
      layer.add(new Konva.Ellipse({
        x: (x1 + x2) / 2,
        y: (y1 + y2) / 2,
        radiusX: Math.abs(x2 - x1) / 2,
        radiusY: Math.abs(y2 - y1) / 2,
        stroke: shape.style.color,
        strokeWidth: shape.style.lineWidth,
      }));
      break;

    case DrawingTool.ELLIPSE_FILLED:
      layer.add(new Konva.Ellipse({
        x: (x1 + x2) / 2,
        y: (y1 + y2) / 2,
        radiusX: Math.abs(x2 - x1) / 2,
        radiusY: Math.abs(y2 - y1) / 2,
        fill: shape.style.color,
      }));
      break;
  }
}
```

---

## UI/UX Requirements

### Toolbar Layout

```
Shapes (collapsible section)
├── [▭ Rectangle]
├── [▬ Filled Rect]
├── [○ Ellipse]
└── [● Filled Ellipse]
```

**Icons**:
- Rectangle: ▭ (Unicode U+25AD)
- Filled Rectangle: ▬ (Unicode U+25AC)
- Ellipse: ○ (Unicode U+25CB)
- Filled Ellipse: ● (Unicode U+25CF)

### Interaction Feedback

- **Preview**: Semi-transparent shape shown while dragging
- **Cursor**: Crosshair cursor when shape tool active
- **Undo**: Shapes support undo/redo like drawings

---

## Testing Requirements

### Unit Tests

```typescript
describe('Shape Tools', () => {
  it('should create line with two points', () => {
    const shape = createLineShape(10, 20, 50, 60);
    expect(shape.type).toBe(DrawingTool.LINE);
    expect(shape.points).toEqual([10, 20, 50, 60]);
  });

  it('should handle negative drag for rectangle', () => {
    // Drag from bottom-right to top-left
    const shape = createRectangleShape(100, 100, 50, 50);
    const rect = renderRectangle(shape);
    expect(rect.x).toBe(50);  // Min of x coords
    expect(rect.y).toBe(50);  // Min of y coords
    expect(rect.width).toBe(50);
    expect(rect.height).toBe(50);
  });

  it('should create filled ellipse without stroke', () => {
    const shape = createEllipseShape(0, 0, 100, 100, { filled: true });
    const ellipse = renderEllipse(shape);
    expect(ellipse.fill).toBeDefined();
    expect(ellipse.stroke).toBeUndefined();
  });
});
```

### Integration Tests

- Drawing a shape syncs to peers in real-time
- Shapes appear in correct z-order (layer order)
- Shapes respect color and line width settings
- Undo removes most recent shape

---

## Accessibility

- Shape tool buttons have descriptive labels
- Keyboard shortcuts: L (Line), R (Rectangle), E (Ellipse)
- Tab navigation through shape tool buttons
- ARIA labels: "Draw straight line", "Draw rectangle", etc.

---

## Performance

- Shape rendering: <16ms (60fps)
- No lag during preview updates
- Efficient Konva object creation (reuse preview object)

---

## Success Metrics

- ✅ 5 shape tools implemented (Line, Rect, Filled Rect, Ellipse, Filled Ellipse)
- ✅ Click-drag interaction working smoothly
- ✅ Real-time preview during drag
- ✅ Shapes sync to peers <100ms
- ✅ Undo/redo working for shapes
- ✅ No visual glitches or rendering artifacts

---

## Implementation Status

**Status**: ✅ Completed (December 2024)

**Components Modified**:
- `Whiteboard.tsx` - Shape creation and rendering logic
- `Toolbar.tsx` - Shape tool buttons in collapsible section
- `packages/shared/src/types/whiteboard.ts` - Shape tool enum values

**Tests**:
- ✅ Unit tests for shape rendering
- ✅ Integration tests for shape sync
- ✅ Manual testing across browsers

---

## Related Specs

- [01-drawing-tools](./01-drawing-tools-v1.0.md) - Pen, Marker, Eraser
- [03-realtime-collaboration](./03-realtime-collaboration-v1.0.md) - WebRTC sync
- [Future: Selection Tool] - Move/resize/delete shapes

---

**Last Updated**: 2024-12-13
**Next Review**: When adding selection/transform tools
