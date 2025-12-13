# Spec 07: Comprehensive Testing Strategy

**Version**: 2.0 (Enhancement)
**Status**: 🟡 Partially Implemented
**Priority**: P1 (Important for Quality)
**Created**: 2024-12-13
**Target**: Phase 4

---

## Overview

Establish a comprehensive testing strategy covering unit tests, integration tests, end-to-end (E2E) tests, and visual regression tests. Increase code coverage to >80% and implement CI/CD pipeline for automated testing.

**Current Testing State**:
- ✅ Unit tests for some components (Vitest + Jest)
- ✅ Basic integration tests
- ❌ No E2E tests
- ❌ No visual regression tests
- ❌ No performance tests
- ❌ No CI/CD pipeline

---

## Goals

- **80% Code Coverage**: Unit tests for all services and hooks
- **E2E Tests**: Critical user flows automated with Playwright
- **Visual Regression**: Prevent UI regressions with snapshot testing
- **Performance Tests**: Ensure latency and rendering benchmarks met
- **CI/CD**: Automated testing on every PR
- **Security Tests**: Automated penetration testing

## Non-Goals

- 100% code coverage (diminishing returns)
- Manual QA team (rely on automated tests)
- Load testing with 100+ concurrent users (out of scope for LAN focus)

---

## Testing Pyramid

```
      /\
     /  \  E2E Tests (10%)
    /____\     - Playwright
   /      \    - Critical flows
  /  Inte  \   Integration Tests (20%)
 /  gration \ - Component + Context
/___________\ - WebRTC mocks
|           | Unit Tests (70%)
|  Unit     | - Pure functions
|  Tests    | - React components
|___________| - Hooks
```

---

## Test Categories

### 1. Unit Tests (70% of tests)

**Scope**: Individual functions, components, and hooks in isolation.

**Tools**: Vitest (frontend), Jest (backend)

**Coverage Target**: >85%

**Examples**:

```typescript
// packages/frontend/src/components/BrushSettings.test.tsx
describe('BrushSettings', () => {
  it('should render shape selector', () => {
    render(<BrushSettings lineWidth={10} brushShape={BrushShape.ROUND} />);
    expect(screen.getByTitle('Round')).toBeInTheDocument();
  });

  it('should call onBrushShapeChange when shape clicked', () => {
    const onChange = vi.fn();
    render(<BrushSettings onBrushShapeChange={onChange} />);
    fireEvent.click(screen.getByTitle('Square'));
    expect(onChange).toHaveBeenCalledWith(BrushShape.SQUARE);
  });
});

// packages/shared/src/utils/validation.test.ts
describe('validateShape', () => {
  it('should accept valid shape', () => {
    const shape: Shape = {
      id: 'abc',
      type: DrawingTool.PEN,
      points: [0, 0, 10, 10],
      style: { color: '#FF0000', lineWidth: 5, opacity: 1 },
      peerId: 'peer1',
      timestamp: Date.now(),
    };
    expect(() => validateShape(shape)).not.toThrow();
  });

  it('should reject shape with invalid type', () => {
    const shape = { type: 'INVALID', points: [] };
    expect(() => validateShape(shape)).toThrow('Invalid shape type');
  });

  it('should reject shape with too many points', () => {
    const shape = {
      type: DrawingTool.PEN,
      points: new Array(50000).fill(0),
    };
    expect(() => validateShape(shape)).toThrow('Points array too large');
  });
});
```

### 2. Integration Tests (20% of tests)

**Scope**: Multiple components working together, context providers, WebRTC interactions.

**Tools**: Vitest + React Testing Library + Mock RTCPeerConnection

**Coverage Target**: >70%

**Examples**:

```typescript
// packages/frontend/src/contexts/WebRTCContext.test.tsx
describe('WebRTCContext Integration', () => {
  it('should connect to signaling server and create peer connection', async () => {
    const mockWs = createMockWebSocket();
    render(
      <WebRTCProvider>
        <TestComponent />
      </WebRTCProvider>
    );

    await waitFor(() => {
      expect(mockWs.send).toHaveBeenCalledWith(
        expect.stringContaining('JOIN_ROOM')
      );
    });
  });

  it('should send drawing message to all peers', async () => {
    const { sendMessage } = renderWithWebRTC(<Whiteboard />);

    const shape: Shape = createMockShape();
    sendMessage({ type: 'SHAPE_ADDED', payload: { shape } });

    await waitFor(() => {
      expect(mockDataChannel.send).toHaveBeenCalledTimes(2); // 2 peers
    });
  });
});
```

### 3. End-to-End Tests (10% of tests)

**Scope**: Full user flows in real browser, including WebRTC connections.

**Tool**: Playwright

**Coverage Target**: 10-15 critical flows

**Critical Flows to Test**:

1. **Room Creation and Joining**
   ```typescript
   test('should create room and allow second user to join', async ({ browser }) => {
     const context1 = await browser.newContext();
     const context2 = await browser.newContext();
     const page1 = await context1.newPage();
     const page2 = await context2.newPage();

     // User 1 creates room
     await page1.goto('http://localhost:5173');
     const roomUrl = await page1.url();

     // User 2 joins room
     await page2.goto(roomUrl);

     // Verify connection status shows 2 peers
     await expect(page1.locator('[data-testid="peer-count"]')).toContainText('2');
     await expect(page2.locator('[data-testid="peer-count"]')).toContainText('2');
   });
   ```

2. **Drawing Synchronization**
   ```typescript
   test('drawing on one peer appears on another', async ({ browser }) => {
     // ... setup two pages in same room ...

     // User 1 draws
     await page1.locator('[data-testid="pen-tool"]').click();
     await page1.locator('canvas').click({ position: { x: 100, y: 100 } });
     await page1.mouse.move(200, 200);
     await page1.mouse.up();

     // Verify drawing appears on User 2's canvas
     await expect(page2.locator('canvas')).toHaveScreenshot('drawing-synced.png');
   });
   ```

3. **Video Call**
   ```typescript
   test('should start video call between peers', async ({ browser }) => {
     // ... setup two pages ...

     // Grant camera/mic permissions
     await context1.grantPermissions(['camera', 'microphone']);
     await context2.grantPermissions(['camera', 'microphone']);

     // User 1 starts call
     await page1.locator('[data-testid="start-call-btn"]').click();

     // Verify video elements appear
     await expect(page1.locator('video')).toBeVisible();
     await expect(page2.locator('video[data-peer-id]')).toBeVisible();
   });
   ```

4. **File Sharing**
5. **Undo/Redo**
6. **Export PNG**
7. **Keyboard Shortcuts**
8. **Theme Switching**

### 4. Visual Regression Tests

**Scope**: Prevent unintended UI changes.

**Tool**: Playwright + Pixelmatch for screenshot comparison

**Examples**:

```typescript
test('toolbar should match snapshot', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await expect(page.locator('.toolbar')).toHaveScreenshot('toolbar.png');
});

test('color picker should match snapshot', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.locator('[data-testid="color-picker-btn"]').click();
  await expect(page.locator('.color-picker')).toHaveScreenshot('color-picker.png');
});
```

### 5. Performance Tests

**Scope**: Ensure latency and rendering targets met.

**Tools**: Playwright Performance API, custom metrics

**Examples**:

```typescript
test('drawing should render at 60fps', async ({ page }) => {
  await page.goto('http://localhost:5173');

  // Start performance measurement
  await page.evaluate(() => {
    performance.mark('draw-start');
  });

  // Draw complex shape
  for (let i = 0; i < 100; i++) {
    await page.mouse.move(i * 5, i * 5);
  }

  // Measure
  const metrics = await page.evaluate(() => {
    performance.mark('draw-end');
    performance.measure('draw', 'draw-start', 'draw-end');
    const measure = performance.getEntriesByName('draw')[0];
    return measure.duration;
  });

  expect(metrics).toBeLessThan(1000 / 60); // <16.67ms per frame
});

test('peer sync latency should be <100ms', async ({ browser }) => {
  // Setup two pages
  const page1 = await context1.newPage();
  const page2 = await context2.newPage();

  // Measure time from draw to receive
  const startTime = Date.now();
  await page1.locator('canvas').click({ position: { x: 100, y: 100 } });

  // Wait for shape to appear on page2
  await page2.waitForSelector('[data-testid="shape-count"]', {
    state: 'visible',
  });
  const endTime = Date.now();

  expect(endTime - startTime).toBeLessThan(100); // <100ms latency
});
```

### 6. Security Tests

**Scope**: Automated penetration testing for common vulnerabilities.

**Tools**: Custom scripts + axe-core for accessibility-related security

**Examples**:

```typescript
test('should reject XSS in text tool', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.locator('[data-testid="text-tool"]').click();

  // Try to inject script
  await page.locator('canvas').click({ position: { x: 100, y: 100 } });
  await page.keyboard.type('<script>alert("XSS")</script>');
  await page.keyboard.press('Enter');

  // Verify script not executed
  const alerts = [];
  page.on('dialog', (dialog) => alerts.push(dialog));

  await page.waitForTimeout(1000);
  expect(alerts.length).toBe(0);

  // Verify text sanitized in DOM
  const textContent = await page.locator('.konvajs-content').textContent();
  expect(textContent).not.toContain('<script>');
});

test('should reject shape with too many points', async ({ page, browser }) => {
  // Create malicious peer that sends huge shape
  const maliciousPage = await browser.newPage();
  await maliciousPage.goto(page.url());

  // Inject malicious shape via console (simulating malicious peer)
  await maliciousPage.evaluate(() => {
    const hugeShape = {
      id: 'malicious',
      type: 'pen',
      points: new Array(100000).fill(0),
      style: { color: '#000', lineWidth: 5, opacity: 1 },
      peerId: 'malicious',
      timestamp: Date.now(),
    };

    // Try to send via data channel mock
    window.postMessage({ type: 'SHAPE_ADDED', payload: { shape: hugeShape } }, '*');
  });

  // Verify error logged and shape not rendered
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.waitForTimeout(500);
  expect(errors.some((e) => e.includes('Points array too large'))).toBe(true);
});
```

---

## CI/CD Pipeline

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
        with:
          version: 8
      - uses: actions/setup-node@v3
        with:
          node-version: 18
          cache: 'pnpm'

      - run: pnpm install
      - run: pnpm build:shared
      - run: pnpm test:coverage

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/coverage-final.json

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v3

      - run: pnpm install
      - run: pnpm build

      - name: Install Playwright
        run: pnpm exec playwright install --with-deps

      - name: Start backend
        run: pnpm --filter @whiteboard/backend start &

      - name: Start frontend
        run: pnpm --filter @whiteboard/frontend dev &

      - name: Wait for servers
        run: npx wait-on http://localhost:5173 http://localhost:3001

      - name: Run E2E tests
        run: pnpm test:e2e

      - name: Upload Playwright report
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: playwright-report
          path: playwright-report/

  accessibility-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v3

      - run: pnpm install
      - run: pnpm build
      - run: pnpm --filter @whiteboard/frontend dev &
      - run: npx wait-on http://localhost:5173

      - name: Run axe accessibility tests
        run: pnpm test:a11y

  security-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: pnpm audit
      - run: pnpm exec snyk test # If using Snyk
```

---

## Test Coverage Requirements

### Minimum Coverage by Package

| Package | Unit | Integration | E2E |
|---------|------|-------------|-----|
| shared | 90% | N/A | N/A |
| backend | 85% | 70% | 10% |
| frontend | 80% | 60% | 15% |

### Critical Files (100% Coverage)

- `packages/shared/src/utils/validation.ts` - Security-critical
- `packages/backend/src/services/room-manager.ts` - Room logic
- `packages/frontend/src/hooks/useMessageRouter.ts` - Message handling
- `packages/frontend/src/contexts/WebRTCContext.tsx` - P2P connections

---

## Implementation Plan

### Phase 1: E2E Test Infrastructure (Week 1)

**Tasks**:
1. Install Playwright: `pnpm add -D @playwright/test`
2. Configure Playwright for multi-browser testing
3. Create test fixtures for room creation
4. Write 3 critical E2E tests (room join, drawing sync, video call)

**Files**:
- `playwright.config.ts` (NEW)
- `tests/e2e/room-creation.spec.ts` (NEW)
- `tests/e2e/drawing-sync.spec.ts` (NEW)

### Phase 2: Visual Regression Tests (Week 1)

**Tasks**:
1. Create baseline screenshots for all components
2. Add snapshot tests to CI/CD
3. Configure Pixelmatch for diff threshold

**Files**:
- `tests/visual/toolbar.spec.ts` (NEW)
- `tests/visual/color-picker.spec.ts` (NEW)

### Phase 3: Increase Unit Test Coverage (Week 2)

**Tasks**:
1. Identify untested files with coverage report
2. Write tests for all hooks
3. Test error paths and edge cases
4. Achieve 80% overall coverage

**Files**:
- Add tests to all existing `*.test.tsx` files

### Phase 4: CI/CD Pipeline (Week 2)

**Tasks**:
1. Create GitHub Actions workflow
2. Configure codecov.io for coverage tracking
3. Add status badges to README
4. Require tests to pass before merge

**Files**:
- `.github/workflows/test.yml` (NEW)
- `.github/workflows/deploy.yml` (NEW - optional)

---

## Success Metrics

- ✅ 80% code coverage overall
- ✅ 10+ E2E tests covering critical flows
- ✅ All tests pass on CI/CD
- ✅ Visual regression tests prevent UI bugs
- ✅ Security tests catch common vulnerabilities
- ✅ Performance tests ensure <100ms latency
- ✅ Zero flaky tests (95%+ reliability)

---

## Testing Best Practices

1. **Arrange-Act-Assert**: Structure all tests with clear setup, action, verification
2. **One assertion per test**: (or logically grouped assertions)
3. **Mock external dependencies**: WebSocket, RTCPeerConnection, localStorage
4. **Test user behavior, not implementation**: Use Testing Library's user-event
5. **Avoid test interdependencies**: Each test should be runnable in isolation
6. **Use descriptive test names**: `it('should reject shape with too many points')`
7. **Test error paths**: Don't just test happy paths

---

## Related Specs

- [05-security](./05-security-v2.0.md) - Security tests needed
- [06-accessibility](./06-accessibility-v2.0.md) - Accessibility tests (axe-core)
- [01-drawing-tools](./01-drawing-tools-v1.0.md) - Drawing functionality to test

---

**Last Updated**: 2024-12-13
**Next Review**: After Phase 4 implementation (CI/CD active)
