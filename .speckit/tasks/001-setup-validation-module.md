# Task 001: Setup Shape Validation Module

**Spec**: [05-security-v2.0.md](../specs/05-security-v2.0.md)
**Plan**: [phase4-security-implementation.md](../plans/phase4-security-implementation.md)
**Priority**: P0 (CRITICAL)
**Status**: 🔴 Not Started
**Assignee**: TBD
**Estimated**: 2-3 hours

---

## Goal

Create a robust validation module for all shapes received from peers to prevent XSS, DoS, and other security vulnerabilities.

---

## Acceptance Criteria

- [ ] `validation.ts` created in `packages/shared/src/utils/`
- [ ] `validateShape()` function validates all shape properties
- [ ] Text content sanitized with DOMPurify
- [ ] Comprehensive unit tests with >95% coverage
- [ ] ValidationError class for typed errors
- [ ] Documentation/JSDoc comments added

---

## Steps

### 1. Install Dependencies

```bash
cd packages/shared
pnpm add dompurify

cd ../..
pnpm add -D @types/dompurify
```

### 2. Create Validation Module

**File**: `packages/shared/src/utils/validation.ts`

Implement:
- `validateShape(shape: unknown): Shape`
- `ValidationError` class
- Constants: `MAX_POINTS`, `MAX_TEXT_LENGTH`, `MAX_LINE_WIDTH`

**Validation Rules**:
- Type: Must be in `DrawingTool` enum
- Points: Array with 2-10000 elements
- LineWidth: 1-100
- Color: Hex format `/^#[0-9A-F]{6}$/i`
- Opacity: 0-1
- Text: Max 1000 chars, sanitized with DOMPurify
- PeerId: Non-empty string
- Timestamp: Positive number

### 3. Write Unit Tests

**File**: `packages/shared/src/utils/validation.test.ts`

Test cases:
```typescript
describe('validateShape', () => {
  it('should accept valid shape');
  it('should reject invalid type');
  it('should reject too many points (>10000)');
  it('should reject too few points (<2)');
  it('should reject invalid lineWidth');
  it('should reject invalid color format');
  it('should reject invalid opacity');
  it('should sanitize XSS in text');
  it('should reject oversized text (>1000 chars)');
  it('should reject missing peerId');
  it('should reject invalid timestamp');
});
```

### 4. Export from Shared Package

**File**: `packages/shared/src/index.ts`

```typescript
export { validateShape, ValidationError } from './utils/validation';
```

### 5. Run Tests

```bash
cd packages/shared
pnpm test validation.test.ts
```

Ensure all tests pass and coverage >95%.

### 6. Update Type Definitions (if needed)

If any types are missing in `packages/shared/src/types/whiteboard.ts`, add them.

---

## Code Reference

See: `packages/shared/src/types/whiteboard.ts:1-50` for `Shape` interface

---

## Testing

### Manual Testing

1. Import `validateShape` in a test script
2. Try valid shapes → should return shape
3. Try invalid shapes → should throw ValidationError
4. Try XSS payloads → should sanitize

### Automated Testing

```bash
pnpm test:shared
```

Coverage report should show >95% for `validation.ts`.

---

## Risks

- **DOMPurify compatibility**: May need different build for Node.js vs browser
  - **Mitigation**: Use `isomorphic-dompurify` if needed

- **Performance**: Validation on every shape might add latency
  - **Mitigation**: Validation is fast (<1ms per shape), acceptable for <100ms target

---

## Dependencies

- None (can be done independently)

---

## Follow-up Tasks

- [ ] Task 002: Create Rate Limiter
- [ ] Task 003: Integrate Validation in useMessageRouter
- [ ] Task 004: Add Security Error UI

---

## Resources

- DOMPurify docs: https://github.com/cure53/DOMPurify
- OWASP XSS Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html

---

**Created**: 2024-12-13
**Last Updated**: 2024-12-13
