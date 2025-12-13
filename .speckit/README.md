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

## Working with GitHub Spec Kit (Official)

This project follows GitHub Spec Kit methodology for spec-driven development with AI agents.

### Official Spec Kit CLI

**Installation** (first time):
```bash
uvx --from git+https://github.com/github/spec-kit.git specify init .
```

When initializing, specify your AI agent:
```bash
specify init . --ai claude    # For Claude Code
specify init . --ai copilot   # For GitHub Copilot
specify init . --ai gemini    # For Gemini CLI
```

### Official Slash Commands

GitHub Spec Kit provides slash commands you use directly in Claude Code or other AI agents:

| Command | Purpose | When to Use |
|---------|---------|-------------|
| `/speckit.constitution` | Define project principles | First step, sets non-negotiable rules |
| `/speckit.specify` or `/specify` | Create feature specification | Describe WHAT and WHY you're building |
| `/speckit.clarify` | Resolve ambiguities | When spec has unclear requirements |
| `/speckit.checklist` | Validate specification | Before moving to planning phase |
| `/speckit.plan` or `/plan` | Create technical plan | Specify HOW: tech stack, architecture |
| `/speckit.analyze` | Audit implementation plan | Ensure consistency with spec |
| `/speckit.tasks` or `/tasks` | Generate task breakdown | Create actionable work items |
| `/speckit.implement` | Execute implementation | Start coding based on tasks |

### Official Spec Kit Workflow

```
1. YOU: /speckit.constitution
   ↓
   CLAUDE: Creates constitution defining project principles

2. YOU: /speckit.specify
   "I want to add room ownership with kick functionality"
   ↓
   CLAUDE: Creates detailed specification (what/why)

3. YOU: /speckit.clarify
   ↓
   CLAUDE: Asks questions to resolve ambiguities

4. YOU: /speckit.plan
   ↓
   CLAUDE: Creates technical implementation plan (how)

5. YOU: /speckit.tasks
   ↓
   CLAUDE: Breaks plan into actionable tasks

6. YOU: /speckit.implement
   ↓
   CLAUDE: Implements tasks, writes code, tests
```

### Example: Adding Security (Official Way)

```bash
# In Claude Code, use slash commands:

You: /speckit.specify
     "Add input validation to prevent XSS and DoS attacks from malicious peers"

Claude: [Creates .speckit/specs/05-security-v2.0.md with requirements]
        "Specification created. Ready to clarify?"

You: /speckit.clarify

Claude: [Asks questions like:]
        "- Should validation happen client-side, server-side, or both?
         - What's the maximum allowed points array size?
         - Should we rate-limit at message level or peer level?"

You: [Answer questions]

Claude: [Updates spec with clarifications]

You: /speckit.plan

Claude: [Creates .speckit/plans/security-implementation.md]
        "Technical plan created. Stack: DOMPurify, RateLimiter class,
         backend room management. Ready to analyze?"

You: /speckit.analyze

Claude: [Validates plan against spec]
        "✅ All requirements addressed
         ✅ No conflicts with constitution
         Ready to create tasks?"

You: /speckit.tasks

Claude: [Creates task files in .speckit/tasks/]
        "Created 6 tasks:
         001-setup-validation-module.md
         002-create-rate-limiter.md
         003-integrate-validation.md
         004-room-ownership-backend.md
         005-room-settings-ui.md
         006-csp-headers.md"

You: /speckit.implement

Claude: [Implements all tasks, writes tests, commits]
        "Implementation complete! All tests passing ✅"
```

---

## Alternative: Manual Workflow (Without Spec Kit CLI)

If you prefer not to use the Spec Kit CLI, you can work directly with spec files:

### Starting a New Implementation

**Option 1: Implement a Full Spec**

```
You: "Please implement the security spec at .speckit/specs/05-security-v2.0.md
following the plan at .speckit/plans/phase4-security-implementation.md"
```

Claude will:
1. Read the spec to understand requirements
2. Read the plan for implementation details
3. Create the necessary files with code
4. Write tests as specified
5. Update the spec status to ✅ when complete

**Option 2: Implement a Single Task**

```
You: "Please complete task .speckit/tasks/001-setup-validation-module.md"
```

Claude will:
1. Read the task file
2. Reference the parent spec and plan
3. Implement exactly what's in the acceptance criteria
4. Run tests to verify completion
5. Mark the task as ✅ Done

**Option 3: Create a New Spec**

```
You: "I want to add a selection tool to move and resize shapes.
Please create a spec following the template in .speckit/README.md"
```

Claude will:
1. Read the constitution to ensure alignment
2. Create `specs/08-selection-tool-v1.0.md`
3. Define functional requirements, acceptance criteria
4. Create a corresponding plan file
5. Break it down into tasks

### Workflow Examples

#### Example 1: Implementing Security (Full Spec)

```bash
# Step 1: Ask Claude to implement the spec
You: "Implement .speckit/specs/05-security-v2.0.md starting with Week 1 tasks"

# Claude will create:
# - packages/shared/src/utils/validation.ts
# - packages/shared/src/utils/validation.test.ts
# - packages/frontend/src/utils/rate-limiter.ts
# - Integration in useMessageRouter.ts
# - Run tests and verify coverage

# Step 2: Review and test
You: "Run the validation tests and show me coverage"

# Step 3: Continue with next phase
You: "Now implement Week 2 of the security plan (Room Ownership)"
```

#### Example 2: Implementing a Single Task

```bash
You: "Complete .speckit/tasks/001-setup-validation-module.md"

# Claude will:
# 1. Read task acceptance criteria
# 2. Install dompurify dependency
# 3. Create validation.ts with all rules
# 4. Write comprehensive tests
# 5. Export from shared package index
# 6. Verify tests pass
# 7. Report completion
```

#### Example 3: Creating a New Feature Spec

```bash
You: "I want to add undo/redo for video call actions. Create a spec for this."

# Claude will:
# 1. Read constitution to understand project principles
# 2. Review existing undo/redo implementation
# 3. Create specs/09-video-undo-redo-v1.0.md with:
#    - Functional requirements
#    - Technical specifications
#    - Acceptance criteria
#    - Test requirements
# 4. Create a plan file
# 5. Break into tasks
# 6. Ask for your approval before implementing
```

### Useful Prompts

**Review and Analyze**:
```
"Review the security spec and tell me what critical risks we're addressing"
"Compare our accessibility spec with WCAG 2.1 AA requirements"
"What's the estimated effort for all Phase 4 specs?"
```

**Planning and Breaking Down**:
```
"Break down the accessibility spec into 2-hour tasks"
"Create a Gantt chart timeline for Phase 4 implementation"
"What dependencies exist between security, accessibility, and testing specs?"
```

**Implementation**:
```
"Implement the input validation module from the security plan"
"Write the E2E tests specified in the testing strategy spec"
"Create the RoomSettings component as described in the security spec"
```

**Testing and Verification**:
```
"Run all tests for the validation module"
"Verify the security implementation meets all acceptance criteria"
"Check code coverage for the modules created"
```

**Documentation**:
```
"Update the security spec status to 'Implemented' and add completion date"
"Add a retrospective section to the spec documenting what we learned"
"Create a changelog entry for this phase"
```

### Tips for Best Results

1. **Reference Spec Files Directly**: Always provide the path to the spec/plan/task file
   - ✅ "Implement `.speckit/specs/05-security-v2.0.md`"
   - ❌ "Implement the security stuff"

2. **Be Specific About Scope**: Indicate which part to implement
   - ✅ "Implement Week 1 (Input Validation) from the security plan"
   - ❌ "Do some security things"

3. **Ask for Verification**: Have Claude verify completion
   - "After implementing, run tests and confirm all acceptance criteria are met"

4. **Iterate on Specs**: Specs can evolve based on implementation learnings
   - "Based on what we learned implementing validation, update the spec with additional edge cases"

5. **Use Tasks for Focused Work**: For 1-4 hour chunks
   - Tasks are perfect for focused implementation sessions
   - Specs are better for understanding the big picture

### Spec-Driven Development Cycle with Claude

```
1. YOU: "Create a spec for [feature]"
   ↓
2. CLAUDE: Creates spec/plan/tasks, asks for approval
   ↓
3. YOU: "Looks good, implement task 001"
   ↓
4. CLAUDE: Implements, tests, reports completion
   ↓
5. YOU: "Continue with task 002"
   ↓
6. CLAUDE: Implements next task
   ↓
   ... (repeat until spec complete) ...
   ↓
7. CLAUDE: Updates spec status to ✅ Implemented
```

### Checking Progress

```bash
# Ask Claude to show status
You: "Show me the status of all specs in .speckit/specs/"

# Claude will list:
# ✅ 01-drawing-tools-v1.0.md (Implemented)
# ✅ 02-shape-tools-v1.0.md (Implemented)
# ✅ 03-realtime-collaboration-v1.0.md (Implemented)
# 🔴 05-security-v2.0.md (Not Implemented)
# 🔴 06-accessibility-v2.0.md (Not Implemented)
# 🟡 07-testing-strategy-v2.0.md (Partially Implemented)
```

### Example: Full Security Implementation

```bash
# Start implementation
You: "Let's implement Phase 4 Security. Start with the validation module
      from .speckit/plans/phase4-security-implementation.md"

# Claude implements Week 1
Claude: "I've created:
- packages/shared/src/utils/validation.ts (validateShape function)
- packages/shared/src/utils/validation.test.ts (15 tests, 100% coverage)
- Installed dompurify dependency
All tests passing. Ready for Week 2?"

# Continue
You: "Yes, continue with Week 2 - Room Ownership"

# Claude implements Week 2
Claude: "I've implemented:
- Room ownership in backend/room-manager.ts
- KICK_PEER signaling message
- RoomSettings.tsx component
- Integration tests
All acceptance criteria met. Proceed with Week 3?"

# Complete
You: "Yes, finish with CSP headers"

# Final update
Claude: "Phase 4 Security complete!
- All acceptance criteria met ✅
- All tests passing ✅
- Updated spec status to Implemented ✅
Ready to commit changes?"
```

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

**Last Updated**: 2024-12-13 (Updated with official GitHub Spec Kit commands)
