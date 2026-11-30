# ADR-0100: The program's messages show in the panel, or under the timeline without it

- **Status:** Accepted
- **Date:** 2026-11-30
- **Deciders:** Federico Vezzoli
- **Related:** PRD-0006 (P6), ADR-0096; issues #683, #684, #703. Supersedes in part ADR-0097 (*Saying so*: where the messages show).

## Context

ADR-0097 shows what reading the program back said under the timeline. The program panel (#684) then listed the same messages, linked to their lines. With the panel open, which is the default, each showed twice, and the timeline's copy hid the current operation and distance, which show only when there is no status.

## Options considered

1. **Only in the panel.** Pros: one place, with links. Cons: hiding the panel hides the warnings, and a program that can't be posted has no text, so no panel to say why.
2. **Only under the timeline.** Pros: always visible. Cons: no links to the lines (PRD-0006's user flow), one truncated line for all of them, and the operation and distance stay hidden.
3. **In the panel while it shows, otherwise under the timeline.** Pros: each message shows once, and none is lost. Cons: they move when the panel is toggled.

## Decision

Option 3. While the program panel shows (it is switched on and there is program text), the program's read failure and warnings show only there. Otherwise they show under the timeline as ADR-0097 describes, including why a program can't be posted. The timeline's other statuses (side hints, simulation errors, skipped operations) don't depend on the panel.

## Consequences

- With the panel open and no other status, the timeline shows the current operation and distance, warnings or not.
- A new program message must be shown in both places.
