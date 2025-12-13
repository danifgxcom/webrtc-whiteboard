# Spec 06: Accessibility (WCAG 2.1 AA Compliance)

**Version**: 2.0 (New Feature)
**Status**: 🔴 Not Implemented
**Priority**: P1 (Important for Inclusive Design)
**Created**: 2024-12-13
**Target**: Phase 4

---

## Overview

Make the WebRTC Whiteboard accessible to users with disabilities, complying with WCAG 2.1 Level AA standards. Ensure keyboard-only navigation, screen reader support, sufficient color contrast, and alternative input methods.

**Current Accessibility Gaps**:
- ❌ No keyboard-only navigation for drawing tools
- ❌ Missing ARIA labels on many buttons
- ❌ No screen reader descriptions for canvas content
- ❌ Insufficient color contrast in some UI elements
- ❌ No keyboard shortcuts documentation
- ❌ Video controls not fully accessible

---

## Goals

- **WCAG 2.1 AA Compliance**: Meet all Level A and AA success criteria
- **Keyboard Navigation**: 100% functionality without mouse
- **Screen Reader Support**: Meaningful descriptions and live regions
- **Color Contrast**: 4.5:1 for normal text, 3:1 for large text/UI components
- **Alternative Text**: All icons and visual elements described
- **Focus Management**: Clear focus indicators and logical tab order

## Non-Goals

- WCAG AAA compliance (aspirational, not required)
- Braille display support (beyond standard screen reader compatibility)
- Sign language interpretation for video calls
- Voice control (future enhancement)

---

## WCAG 2.1 Level AA Requirements

### Principle 1: Perceivable

#### 1.1 Text Alternatives
**Success Criterion 1.1.1**: All non-text content has text alternative.

**Implementation**:
```tsx
// All icon buttons need aria-label
<button
  className="tool-btn"
  onClick={() => onToolChange(DrawingTool.PEN)}
  aria-label="Select Pen tool for drawing"
  title="Pen (Keyboard: P)"
>
  <span aria-hidden="true">✏️</span>
</button>

// Canvas drawings need description
<canvas
  ref={canvasRef}
  aria-label={`Whiteboard with ${shapes.length} drawn elements`}
  role="img"
/>

// Live region for drawing updates
<div
  role="status"
  aria-live="polite"
  aria-atomic="true"
  className="sr-only"
>
  {lastAction && `${lastAction.peerId} drew a ${lastAction.tool}`}
</div>
```

#### 1.3 Adaptable
**Success Criterion 1.3.1**: Info and relationships conveyed through presentation can be programmatically determined.

**Implementation**:
- Use semantic HTML (`<nav>`, `<main>`, `<aside>`)
- Toolbar sections use `<section>` with headings
- Form inputs have associated `<label>` elements

```tsx
<nav aria-label="Drawing tools">
  <section aria-labelledby="brush-tools-heading">
    <h3 id="brush-tools-heading">Brush Tools</h3>
    {/* Tool buttons */}
  </section>
</nav>
```

#### 1.4.3 Contrast (Minimum)
**Success Criterion**: 4.5:1 for normal text, 3:1 for large text and UI components.

**Audit & Fix**:
```css
/* BEFORE (insufficient contrast) */
.tool-btn {
  color: #888;  /* 2.8:1 on #fff - FAIL */
}

/* AFTER (sufficient contrast) */
.tool-btn {
  color: #595959; /* 4.5:1 on #fff - PASS */
}

/* Check with browser DevTools Lighthouse or axe */
```

**Tool**: Use https://webaim.org/resources/contrastchecker/

#### 1.4.11 Non-text Contrast
**Success Criterion**: 3:1 for UI components and graphical objects.

**Implementation**:
- Tool buttons: border/background contrast ≥ 3:1
- Focus indicators: visible against all backgrounds
- Color picker swatches: borders for low-contrast colors

### Principle 2: Operable

#### 2.1.1 Keyboard
**Success Criterion**: All functionality available from keyboard.

**Current Gaps**:
- ❌ Drawing requires mouse
- ❌ Video controls partially keyboard-accessible
- ✅ Tool selection has keyboard shortcuts (partial)

**Implementation**:
```tsx
// Keyboard shortcuts for all tools
const handleKeyDown = (e: KeyboardEvent) => {
  if (e.ctrlKey || e.metaKey) return; // Don't override browser shortcuts

  switch (e.key.toLowerCase()) {
    case 'p': setTool(DrawingTool.PEN); break;
    case 'm': setTool(DrawingTool.MARKER); break;
    case 's': setTool(DrawingTool.SPRAY); break;
    case 'c': setTool(DrawingTool.CALLIGRAPHY); break;
    case 'e': setTool(DrawingTool.ERASER); break;
    case 'l': setTool(DrawingTool.LINE); break;
    case 'r': setTool(DrawingTool.RECTANGLE); break;
    case 't': setTool(DrawingTool.TEXT); break;
    case 'z': if (e.ctrlKey) undo(); break;
    case 'y': if (e.ctrlKey) redo(); break;
  }
};

// Arrow keys to move drawing cursor (alternative to mouse)
const handleArrowKeys = (e: KeyboardEvent) => {
  if (!drawingMode) return;

  const step = e.shiftKey ? 10 : 1;
  switch (e.key) {
    case 'ArrowUp': cursorY -= step; break;
    case 'ArrowDown': cursorY += step; break;
    case 'ArrowLeft': cursorX -= step; break;
    case 'ArrowRight': cursorX += step; break;
  }

  updateCursorPosition(cursorX, cursorY);
};

// Spacebar to "draw" at current cursor position
if (e.key === ' ' && drawingMode) {
  addPointToCurrentStroke(cursorX, cursorY);
}
```

#### 2.1.2 No Keyboard Trap
**Success Criterion**: Keyboard focus can move away from any focusable component.

**Implementation**:
- Modal dialogs (file sharing, room settings) have Escape key to close
- Tab key cycles through all interactive elements
- No infinite focus loops

#### 2.4.3 Focus Order
**Success Criterion**: Logical tab order matching visual order.

**Implementation**:
```tsx
// Explicit tab indices (use sparingly, usually not needed)
<Toolbar tabIndex={0} />
<Whiteboard tabIndex={0} />
<VideoGrid tabIndex={0} />

// Ensure toolbar buttons tab in visual order (left-to-right, top-to-bottom)
```

#### 2.4.7 Focus Visible
**Success Criterion**: Keyboard focus indicator is visible.

**Implementation**:
```css
/* Custom focus indicator (don't remove outline!) */
button:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

/* High contrast focus for accessibility */
@media (prefers-contrast: high) {
  button:focus-visible {
    outline: 3px solid #000;
  }
}
```

### Principle 3: Understandable

#### 3.1.1 Language of Page
**Success Criterion**: Default human language can be programmatically determined.

**Implementation**:
```html
<html lang="en">
```

#### 3.2.1 On Focus
**Success Criterion**: Focusing a component doesn't automatically change context.

**Implementation**:
- Tool selection doesn't auto-start drawing
- Tabbing through color swatches doesn't change color (need click/Enter)
- Video player doesn't auto-play on focus

#### 3.3.1 Error Identification
**Success Criterion**: Errors are identified and described in text.

**Implementation**:
```tsx
// File sharing error example
{uploadError && (
  <div role="alert" aria-live="assertive" className="error">
    <strong>Upload failed:</strong> {uploadError.message}
  </div>
)}

// Shape validation error
{invalidShapeError && (
  <div role="alert" className="error">
    Received invalid data from peer {peerId}. Drawing may be incomplete.
  </div>
)}
```

### Principle 4: Robust

#### 4.1.2 Name, Role, Value
**Success Criterion**: Name and role can be programmatically determined; user-settable values can be set programmatically.

**Implementation**:
```tsx
// Slider with accessible name and value
<label htmlFor="brush-size-slider" className="sr-only">
  Brush size
</label>
<input
  type="range"
  id="brush-size-slider"
  min="1"
  max="50"
  value={lineWidth}
  onChange={(e) => setLineWidth(Number(e.target.value))}
  aria-valuenow={lineWidth}
  aria-valuemin={1}
  aria-valuemax={50}
  aria-label={`Brush size: ${lineWidth} pixels`}
/>
<output htmlFor="brush-size-slider" aria-live="polite">
  {lineWidth}px
</output>
```

---

## Functional Requirements

### FR-01: Keyboard-Only Drawing

**Acceptance Criteria**:
- Arrow keys move virtual cursor
- Spacebar adds point to current stroke
- Enter finalizes stroke
- Escape cancels current stroke

**Alternative**: Provide simplified keyboard drawing mode with grid snap

### FR-02: Screen Reader Announcements

**Acceptance Criteria**:
- Tool changes announced: "Pen tool selected"
- Drawing actions announced (throttled): "Alice drew a rectangle"
- Peer join/leave announced: "Bob joined the room"
- Errors announced immediately (assertive live region)

**Implementation**:
```tsx
const LiveRegion: React.FC = () => {
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    // Listen to context events
    const handleToolChange = (tool: DrawingTool) => {
      setAnnouncement(`${toolName(tool)} tool selected`);
    };

    // Auto-clear after 3s
    const timer = setTimeout(() => setAnnouncement(''), 3000);
    return () => clearTimeout(timer);
  }, [announcement]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {announcement}
    </div>
  );
};
```

### FR-03: High Contrast Mode

**Acceptance Criteria**:
- Respect `prefers-contrast: high` media query
- All UI elements visible in Windows High Contrast Mode
- Focus indicators extra bold in high contrast

**Implementation**:
```css
@media (prefers-contrast: high) {
  .tool-btn {
    border: 2px solid currentColor;
  }

  .tool-btn.active {
    background: CanvasText;
    color: Canvas;
  }
}
```

### FR-04: Keyboard Shortcuts Help

**Acceptance Criteria**:
- Help dialog (Shift+?) listing all shortcuts
- Shortcuts visible in tooltips
- Shortcuts localized (if app supports i18n)

**Shortcuts Table**:
| Key | Action |
|-----|--------|
| P | Pen tool |
| M | Marker tool |
| S | Spray tool |
| C | Calligraphy tool |
| E | Eraser tool |
| L | Line tool |
| R | Rectangle tool |
| T | Text tool |
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+Shift+C | Clear all |
| Ctrl+Shift+E | Export PNG |
| Space | Pan mode (hold) |
| +/- | Zoom in/out |
| 0 | Reset zoom |
| Shift+? | Help dialog |
| Escape | Cancel current action |

### FR-05: Color Blindness Support

**Acceptance Criteria**:
- Color picker includes color names/labels
- Don't rely solely on color to convey information
- Provide patterns/shapes in addition to colors (optional)

**Implementation**:
```tsx
<button
  className="color-btn"
  style={{ background: '#FF0000' }}
  aria-label="Red (hex: #FF0000)"
  title="Red"
>
  <span className="sr-only">Red</span>
</button>
```

---

## Testing Requirements

### Automated Testing

```bash
# Install axe-core for accessibility testing
pnpm add -D @axe-core/react

# In tests
import { axe, toHaveNoViolations } from 'jest-axe';

describe('Toolbar Accessibility', () => {
  it('should have no accessibility violations', async () => {
    const { container } = render(<Toolbar {...props} />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
```

### Manual Testing Checklist

- [ ] Navigate entire app using Tab key only
- [ ] Activate all buttons/links using Enter/Space
- [ ] Use app with screen reader (NVDA, JAWS, VoiceOver)
- [ ] Test with browser zoom at 200%
- [ ] Test in Windows High Contrast Mode
- [ ] Test with keyboard shortcuts only (no mouse)
- [ ] Verify focus indicators visible on all elements
- [ ] Check color contrast with Lighthouse/axe DevTools

### Screen Reader Testing

**Tools**:
- Windows: NVDA (free) or JAWS
- macOS: VoiceOver (built-in)
- Linux: Orca

**Test Scenarios**:
1. Navigate toolbar and select a tool
2. Change brush size using slider
3. Receive announcement when peer joins
4. Hear description of canvas content
5. Access video call controls

---

## Implementation Plan

### Phase 1: ARIA Labels & Semantic HTML (Week 1)

**Tasks**:
1. Add `aria-label` to all icon buttons
2. Wrap toolbar in `<nav aria-label="...">`
3. Add `role="status"` live regions for announcements
4. Create `<LiveRegion />` component

**Files**:
- `packages/frontend/src/components/Toolbar.tsx`
- `packages/frontend/src/components/LiveRegion.tsx` (NEW)
- `packages/frontend/src/components/Whiteboard.tsx`

### Phase 2: Keyboard Navigation (Week 2)

**Tasks**:
1. Implement keyboard shortcuts for all tools
2. Add arrow key navigation for virtual cursor
3. Spacebar to draw, Enter to finalize
4. Create KeyboardShortcutsHelp dialog
5. Write keyboard navigation tests

**Files**:
- `packages/frontend/src/hooks/useKeyboardShortcuts.ts` (MODIFY)
- `packages/frontend/src/components/KeyboardShortcutsHelp.tsx` (NEW)

### Phase 3: Color Contrast Audit (Week 2)

**Tasks**:
1. Run Lighthouse accessibility audit
2. Fix all color contrast issues (4.5:1 minimum)
3. Add high contrast mode CSS
4. Update theme variables for sufficient contrast

**Files**:
- `packages/frontend/src/index.css`
- `packages/frontend/src/components/*.css`

### Phase 4: Screen Reader Testing (Week 3)

**Tasks**:
1. Test with NVDA/VoiceOver
2. Fix announcements based on user feedback
3. Add more descriptive ARIA labels
4. Test with real users with disabilities (if possible)

---

## Success Metrics

- ✅ Zero critical axe-core violations
- ✅ Lighthouse accessibility score ≥ 95
- ✅ 100% keyboard navigable
- ✅ All WCAG 2.1 Level AA criteria met
- ✅ Color contrast ≥ 4.5:1 for all text
- ✅ Screen reader can describe all major features
- ✅ Focus indicators visible on all interactive elements

---

## Open Questions

- ❓ Should we provide audio descriptions for drawings?
  - **Recommendation**: Not required for AA. Consider for AAA.

- ❓ Keyboard-only drawing feasible for complex sketches?
  - **Recommendation**: Provide basic grid-based drawing. Mouse still preferred for freeform.

- ❓ Support for switch devices (assistive technology)?
  - **Recommendation**: If keyboard-accessible, switch devices should work. Test if possible.

---

## Related Specs

- [05-security](./05-security-v2.0.md) - Accessible security UI (kick peer dialog)
- [01-drawing-tools](./01-drawing-tools-v1.0.md) - Tools needing keyboard shortcuts
- [07-testing](./07-testing-v2.0.md) - Automated accessibility testing

---

**Last Updated**: 2024-12-13
**Next Review**: After Phase 4 implementation and user testing
