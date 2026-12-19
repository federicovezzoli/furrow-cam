# ADR-0101: Waterline finishing can fill the shallow areas between its contours

- **Status:** Accepted; superseded in part by [ADR-0102](0102-waterline-laps-the-model-outline.md) (filling with the model boundary laps the model's outline)
- **Date:** 2026-11-30
- **Deciders:** Federico Vezzoli
- **Related:** PRD-0005 (S10), ADR-0030, ADR-0035, ADR-0063, ADR-0073, ADR-0099; issue #700. Extends ADR-0039. Supersedes in part ADR-0064 (waterline keeps to the model's outline), when filling is on.

## Context

Waterline contours are a step-down apart in height, so on a slope they are `stepDown / tan(slope)` apart seen from above. Flat areas between them aren't cut, and gentle slopes keep wide ridges, or stock the tool never touches. On a windsurf board 280 mm long (`tavola3.step`), a 6 mm ball end mill with a 0.5 mm step-down leaves 14.8% of the top untouched without roughing. A smaller step-down only narrows the gaps, at the cost of many more contours on the steep parts. ADR-0039 left combining strategies by slope open.

ADR-0064 keeps waterline to the model's outline, because its contours can't sweep the flat floor around it. Passes over flat areas can.

## Decision

- **Data:** the waterline strategy gains a required `fillShallow`. Schema v48 sets it to `false` on existing operations, so their toolpaths don't change. Picking waterline in the app sets it to `true`. The MCP server requires it, like the strategy's other fields. The operation's `stepOver`, which waterline otherwise ignores, spaces the passes.
- **Where:** cells of the tip map (ADR-0039) that slope less than `stepDown / spacing`, by central differences, where `spacing` is the step-over in millimetres. Contours there would be further apart than the step-over, so there is no angle to set. The area is grown by at least `spacing` along both axes. That overlaps the contours where steep and shallow meet. It also covers steep parts too low for a contour to cross: going up or down one, a contour or a shallow cell is at most `spacing` away.
- **Passes:** every contour is kept and cut first. Zig-zag passes along X follow on the rows a parallel operation at 0° would use, cut where they are in the area. They share the parallel strategy's code (`passesSteps`), with its checks between samples (ADR-0070, ADR-0073) and its rest machining. Heights come from the tip map, or from dropping the tool again for a row that goes past the grid.
- **Links:** the tool stays down between two passes only if the way, straight or round one corner, is at most two tool diameters long in all and inside the area, checked every half cell. Within shapes it must be inside them too. Otherwise it retracts, so it never feeds across a steep part to another shallow area.
- **Boundary:** with filling on, contours and passes both use the operation's boundary. With a margin or the whole stock, the grid has the same margin around the model as for parallel passes, contours are cut at the edges of the area covered, and the floor past the grid counts as shallow. Resizing the stock then recomputes the toolpath. With filling off, ADR-0064's rule stays. Past the grid, only passes go round a touch-off pad or a holding tab, as with parallel finishing.
- **Shapes** (ADR-0099): passes and links stay inside them. Laps along the whole of their edges come last, as with parallel and spiral finishing (`edgeLaps`). Rows may stop up to a step-over short of an edge, and so may contours on a steep part where the edge runs along them, as outlines from *Drawings from model* can. An area narrower than that between two contours would get no cut at all. Laps follow the model up and down steep parts, so unlike links between passes they may run from one shallow area to another, and an area with no shallow parts gets laps as well as its contours. With filling off, waterline still has no laps.
- **Progress:** the last fifth of the progress after the setup goes to filling, 30% of it to finding the area. It yields every 256 rows or columns while finding it and after each pass, so it can be cancelled in between.

Passes that follow the surface, a threshold or angle to set, and leaving out contours in shallow areas are out of scope.

## Consequences

- **What is left:** on a flat face of any slope, neighbouring contours or passes are at most `g = √(spacing² + stepDown²)` apart along the surface. A ball of radius `R` leaves scallops of about `g² / 8R`, or `g² / 8 · (1/R + 1/ρ)` on a crest of radius `ρ`. Straight up, that is divided by the cosine of the slope, plus `RELIEF_TOLERANCE` (0.02 mm) and up to a cell times the slope. The tests hold a bump sloping from 0° to 53° to it, flat top and floor included, for three pairs of step-down and step-over. It doesn't apply where the tool doesn't fit, such as an inside corner, or at the edges of the area covered.
- **At the model's outline**, a steep face can keep a ridge. The last contour can stop up to nearly a step-over short of an edge that runs along it, and only shapes get laps along their edges. On a 45° ramp down to the outline, with a 3 mm ball, a 0.5 mm step-down and a 30% step-over, up to 0.99 mm is left at the low edge, against 0.68 mm for parallel passes at 0°. Of that, about 0.57 mm stays even with a lap along the outline, as the tool's centre can't go past it. At 10%, that slope is filled, and both leave 0.61 mm. Contours alone leave the same 0.99 mm. A lap along the outline is left to #712, as it would go round every model filled.
- On the board, filling at a 10% step-over without roughing leaves nothing untouched. The share with more than 0.4 mm left falls from 35.7% to 0.02%, and with more than 0.1 mm from 58.6% to 0.4%, the same as parallel passes at 90°. With a margin or the whole stock, nothing has more than 0.1 mm left. Feed moves go from 11.0 m to 50.1 m; parallel takes 37.6 m. These figures were measured as in the issue, on a 0.2 mm grid, without the board's outer millimetre and without holding tabs.
- A small step-over makes more of the model count as shallow. With a 0.5 mm step-down, areas up to 40° are filled for a 6 mm ball at 10%, and up to 59° for a 3 mm one. A smaller step-down or a larger step-over fills less.
- ADR-0039's relief isn't in the repository, so a synthetic one of the same size was used (300 × 200 mm, 120,000 triangles, 3 mm ball, 10% step-over, 0.5 mm step-down). On an Apple M1 Pro in Node 22, it takes 11.7 s with filling off and 12.6 s with it on, against 3.1 s for parallel passes. Nearly all of that relief is under 59°, so almost all of it is filled. No step between two progress reports took more than 0.2 s. The area takes one byte per cell besides the tip map.
- Areas filled are cut twice, by the contours and by the passes.
- Documents saved from now on don't open in releases before schema version 48.
