# WebRTC Whiteboard - Spec Kit Directory

This directory contains specification-driven development (SDD) artifacts following the GitHub Spec Kit methodology.

---

## Directory Structure

```
.speckit/
├── README.md              # This file
├── constitution/          # Project vision and principles
│   └── README.md         # Core constitution document
├── specs/                 # Feature specifications
│   ├── 01-drawing-tools-v1.0.md        (✅ Implemented)
│   ├── 02-shape-tools-v1.0.md          (✅ Implemented)
│   ├── 03-realtime-collaboration-v1.0.md (✅ Implemented)
│   ├── 05-security-v2.0.md             (🔴 Not Implemented)
│   ├── 06-accessibility-v2.0.md        (🔴 Not Implemented)
│   └── 07-testing-strategy-v2.0.md     (🟡 Partially Implemented)
├── plans/                 # Technical implementation plans
│   └── phase4-security-implementation.md
└── tasks/                 # Actionable task breakdowns
    └── 001-setup-validation-module.md
```

---

## Workflow

### 1. Constitution

The **constitution** defines the project's core vision, principles, and non-goals. It serves as the north star for all decisions.

**Location**: `constitution/README.md`

**Updates**: Only when fundamental project direction changes (rare).

### 2. Specifications

**Specs** describe **what** to build, **why**, and **what success looks like**. They are versioned and can be retroactive (documenting existing features) or forward-looking (new features).

**Naming Convention**: `<number>-<feature-name>-v<major>.<minor>.md`

Examples:
- `01-drawing-tools-v1.0.md` - Original drawing tools spec
- `05-security-v2.0.md` - Security enhancements (v2.0 indicates new major feature)

**Version Semantics**:
- `v1.0` - Initial spec
- `v1.1` - Minor updates (clarifications, small additions)
- `v2.0` - Major changes or entirely new feature set

**Status Indicators**:
- ✅ **Implemented**: Feature fully built and tested
- 🟡 **Partially Implemented**: Some parts done, some pending
- 🔴 **Not Implemented**: Planned but not started

### 3. Plans

**Plans** describe **how** to implement a spec. They include:
- Architecture changes
- File structure
- Code examples
- Dependencies
- Testing strategy
- Rollout approach

**Location**: `plans/<descriptive-name>.md`

Examples:
- `phase4-security-implementation.md`
- `accessibility-wcag-compliance.md`

### 4. Tasks

**Tasks** are granular, actionable work items derived from plans. Each task:
- Can be completed in 1-4 hours
- Has clear acceptance criteria
- References parent spec and plan

**Naming Convention**: `<number>-<task-name>.md`

Examples:
- `001-setup-validation-module.md`
- `002-create-rate-limiter.md`

---

## How to Use This Structure

### For New Features

1. **Write a Spec**: Define the feature in `specs/XX-feature-name-v1.0.md`
2. **Create a Plan**: Detail the implementation in `plans/feature-implementation.md`
3. **Break into Tasks**: Create actionable tasks in `tasks/`
4. **Implement**: Code according to plan and tasks
5. **Update Spec Status**: Mark as ✅ Implemented when done

### For Documenting Existing Features (Retroactive)

1. **Write a Spec**: Document what exists in `specs/XX-feature-name-v1.0.md`
2. **Mark as Implemented**: Status = ✅ Implemented
3. **Include "Retroactive" Note**: Indicate it was spec-after-code

Examples in this repo:
- `01-drawing-tools-v1.0.md` (retroactive)
- `02-shape-tools-v1.0.md` (retroactive)
- `03-realtime-collaboration-v1.0.md` (retroactive)

### For Bug Fixes

Small bug fixes don't need full specs. For significant bugs:
- Update the relevant spec with lessons learned
- Increment version (e.g., v1.0 → v1.1) if requirements change

### For Architecture Changes

Update the spec and plan, then create tasks. Major architecture changes may warrant a new spec version (v1.0 → v2.0).

---

## Spec Template

```markdown
# Spec XX: Feature Name

**Version**: 1.0
**Status**: 🔴 Not Implemented
**Priority**: P0/P1/P2
**Created**: YYYY-MM-DD
**Implemented**: YYYY-MM-DD (or "Not yet")

---

## Overview

[Brief description]

## Goals

- Goal 1
- Goal 2

## Non-Goals

- What this spec does NOT cover

---

## Functional Requirements

### FR-01: Requirement Name

**Description**: ...

**Acceptance Criteria**:
- [ ] Criterion 1
- [ ] Criterion 2

**Implementation Details**:
[Code examples, architecture notes]

---

## Technical Specifications

[Data structures, APIs, algorithms]

---

## UI/UX Requirements

[Mockups, interaction flows]

---

## Testing Requirements

[Unit tests, integration tests, manual testing]

---

## Implementation Plan

[Step-by-step guide or link to plan file]

---

## Success Metrics

- ✅ Metric 1
- ✅ Metric 2

---

## Related Specs

- [Link to related specs]

---

**Last Updated**: YYYY-MM-DD
```

---

## Plan Template

```markdown
# Plan: Feature Implementation

**Spec Reference**: [spec-file.md](../specs/spec-file.md)
**Priority**: P0/P1/P2
**Estimated Effort**: X weeks
**Dependencies**: ...

---

## Overview

[Summary]

---

## Architecture Changes

[New components, modified files]

---

## Implementation Steps

### Week 1: Phase Name

#### Task 1.1: Task Name

**File**: `path/to/file.ts`

[Code examples, detailed steps]

---

## Testing Strategy

[How to test this implementation]

---

## Success Criteria

[How to know implementation is complete]

---

**Estimated Timeline**: X weeks
```

---

## Task Template

```markdown
# Task XXX: Task Name

**Spec**: [spec-file.md](../specs/spec-file.md)
**Plan**: [plan-file.md](../plans/plan-file.md)
**Priority**: P0/P1/P2
**Status**: 🔴 Not Started / 🟡 In Progress / ✅ Done
**Assignee**: Name
**Estimated**: X hours

---

## Goal

[What this task accomplishes]

---

## Acceptance Criteria

- [ ] Criterion 1
- [ ] Criterion 2

---

## Steps

1. Step 1
2. Step 2
3. ...

---

## Testing

[How to verify this task is complete]

---

## Follow-up Tasks

- [ ] Next task

---

**Created**: YYYY-MM-DD
```

---

## Current Project Status

### Completed (Phase 1-3)

- ✅ Drawing Tools (Pen, Marker, Spray, Calligraphy, Eraser)
- ✅ Brush Shapes (Round, Square, Flat)
- ✅ Shape Tools (Rectangle, Ellipse, Line, filled variants)
- ✅ Real-time Collaboration (WebRTC P2P)
- ✅ Cursor Tracking
- ✅ Video/Audio Calls
- ✅ File Sharing
- ✅ Text Tool
- ✅ Undo/Redo
- ✅ Export PNG
- ✅ Basic unit tests

### In Progress (Phase 4)

- 🔴 Security Hardening (spec written, not implemented)
- 🔴 Accessibility (WCAG 2.1 AA) (spec written, not implemented)
- 🟡 Comprehensive Testing (partial - need E2E and visual regression)

### Roadmap (Future Phases)

- Selection tool (move/resize/delete shapes)
- Layer system
- Persistent storage (database)
- Image import/paste
- More brush effects
- Custom color palettes
- Whiteboard templates

---

## Contributing

When contributing new features:

1. **Start with a Spec**: Don't code first, spec first
2. **Reference the Constitution**: Ensure alignment with project principles
3. **Create a Plan**: Detail the implementation approach
4. **Break into Tasks**: Make work bite-sized and trackable
5. **Update Status**: Keep spec status current (🔴 → 🟡 → ✅)

---

## Resources

- **GitHub Spec Kit**: https://github.com/github/spec-kit
- **Spec-Driven Development**: https://github.blog/engineering/ai-coding-agents/spec-driven-development/
- **Project README**: `../README.md`
- **Architecture Doc**: `../ARCHITECTURE.md`

---

**Last Updated**: 2024-12-13
