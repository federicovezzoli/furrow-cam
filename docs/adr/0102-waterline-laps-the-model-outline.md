# ADR-0102: Waterline filling shallow areas laps the model's outline

- **Status:** Accepted
- **Date:** 2026-12-19
- **Deciders:** Federico Vezzoli
- **Related:** PRD-0005 (S10), ADR-0064, ADR-0099; issue #712. Extends ADR-0101. Supersedes in part ADR-0101 (only shapes get laps along their edges).

## Context

With *Finish shallow areas* on, waterline finishing can leave a ridge where a steep face ends at the model's outline (ADR-0101, Consequences). The last contour can stop up to nearly a step-over short of an edge that runs along it, and the steep cells there get no passes. Only shapes got laps along their edges (`edgeLaps`, ADR-0099), because the laps followed `within`, which is empty for the other boundaries.

On a 20 × 20 × 20 mm ramp at 45° down along X, with a 3 mm ball, a 0.5 mm step-down and the model boundary, without roughing, the most left within 1.5 mm of the low edge (0.1 mm grid) was:

| Step-over | Filling off | Filling on | Parallel 0° | Parallel 90° |
| --- | --- | --- | --- | --- |
| 30% | 0.99 mm | 0.99 mm | 0.68 mm | 0.61 mm |
| 10% | 0.99 mm | 0.61 mm | 0.61 mm | 0.61 mm |

## Options considered

1. **Lap every edge of the area covered**, steep or not, as shapes are lapped.
2. **Lap only the steep parts of the edges.** Fewer moves, but the cells' slope is measured on the tip map with central differences, so a lap would start and stop at the grid's resolution, with a plunge at each start. A shallow edge is already reached by the passes, so a lap there costs a pass's length at most and cuts next to nothing.
3. **Lap every boundary's edges**, margin and whole stock included.

## Decision

- **With the model boundary and filling on**, laps go along the whole of the edges of the area covered, which is the rectangle round the model, after the passes (option 1). They are the same laps as within shapes (`edgeLaps`): they follow the model up and down, skip gaps narrower than the tool, and with rest machining only cut where material is left. An area with no shallow parts gets them as well as its contours, as within shapes.
- **With a margin or the whole stock**, there are no laps. The floor past the model counts as shallow there (ADR-0101), so passes already run out past the outline. On the ramp, 0.12 mm is left at the low edge with a 5 mm margin or stock past it, against 0.20 mm for parallel passes at 0° with the same margin. With the stock's edge at the outline, the area stops there, and 0.67 mm is left, against 0.68 mm for parallel passes: laps would go round the stock's edge at the floor.
- **Shapes** keep their laps (ADR-0099). With filling off, waterline still has no laps (ADR-0064), and parallel and spiral finishing don't change.
- **A model past the stock's edge** is lapped along its outline, past the stock, as passes with the model boundary already go there. The laps follow the model, so they never feed below it.

## Consequences

- On the ramp, filling with a lap leaves 0.57 mm at the low edge at both 30% and 10% step-over, below parallel passes at 0°. That is the least the tool can leave: its centre can't go past the outline. A ramp at 69°, still steep at 10%, leaves 2.64 mm, against 2.74 mm for parallel passes and 2.87 mm without the lap. The tests hold both to parallel passes, and to filling off.
- Every waterline operation with filling on and the model boundary gets one lap round the model, typically its perimeter at the floor, plus the climbs at its ends. Within shapes, it got them already.
- With holding tabs or a touch-off pad on the outline, the laps go round them as passes do, with the same tool drop.
- Toolpaths of waterline operations with filling off, of parallel and spiral finishing, and of operations within shapes, a margin or the whole stock don't change.
