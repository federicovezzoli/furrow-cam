# ADR-0099: 3D operations can be limited to shapes, with the whole model's height map

- **Status:** Accepted
- **Date:** 2026-11-29
- **Deciders:** Federico Vezzoli
- **Related:** PRD-0005 (S4, S5, S10, S14, S15), ADR-0030, ADR-0038, ADR-0039, ADR-0085, ADR-0094; issue #699. Supersedes in part ADR-0064 (waterline keeps to the model's outline whatever the boundary).

## Context

Many models are freeform only in part, such as a box with a carved rim round a flat floor. "Drawings from model" (ADR-0094) gives the outlines to cut the rest with pockets and profiles, but a 3D operation covers at least the rectangle around its model. On a 50 × 50 × 46 mm box with a 6 mm rim, 73% of finishing's feed moves and 97% of roughing's were over the floor a pocket cuts.

## Options considered

1. **Split the mesh** along the outlines and machine each part as a model. Cons: the rim's rectangle still holds the hole, where nothing is left of the floor to stop the tool. On that box, finishing the rim alone cut through the floor. The tool would also no longer follow the surface beside a part, and editing meshes is a non-goal (PRD-0005).
2. **Limit the area the tool's centre covers**, and keep the whole model's height map. Pros: the tool follows what is beside the area too, and any drawing can bound it. Cons: every strategy, and every move between passes, has to stay inside an area of any form.

For the edges, the whole tool could stay inside the area instead of its centre. It would spare stock beside the area, but leave a strip a tool's radius wide unfinished along them, a quarter of that rim's width on each side with a 3 mm tool.

## Decision

Option 2, with the tool's centre reaching the edges:

- **Data:** `RoughingBoundary` gains `{ type: "shapes" }`. The shapes are the operation's `targets`, which it needs and the other boundaries don't allow, so path selection, hiding, duplicating and removing drawings work as for 2D operations. Removing the last one's drawing removes the operation: it never covers the whole model instead. The document schema goes to version 47, and existing operations don't change. *Selected shapes*, in both operations' panels and the MCP server, sets or clears the boundary and the shapes in one undo step. It needs a closed path.
- **Area** (`shapesArea` in `toolpaths/relief/area.ts`): what the closed paths enclose, even-odd, cut off at the rectangle around the model as seen from above. Open paths and points are left out with a warning. Parts no wider than 0.1 mm are left out too (`opening`), which rounds sharp outward corners, more the sharper they are (the tip of a 90° corner moves in 0.035 mm, 60° 0.075 mm, 30° 0.18 mm and 15° 0.38 mm), and the laps along the edges stop that far short of it. Two shapes that share a curve may follow it with different lines, and passes would cut along the slivers between them. The width is the most a circle that "Drawings from model" fits to a ring may stray from its facets (ADR-0094), so a level drawn as facets leaves none beside an outline drawn as a circle. An empty area gives a warning and no toolpath. The area doesn't depend on the stock. On the bottom side the shapes are turned over with it.
- **Edges:** the tool's centre stays inside the area or on its edge, as at the model's outline, so the tool cuts up to its radius past it. It is dropped onto the whole model, so it never cuts below the model and the stock to leave.
- **Straight passes** (linear roughing, parallel and spiral finishing) are cut where they are inside. Rows follow each other down one side of a hole before the other (`chainRuns`), so the tool doesn't cross it on every row. As rows may stop up to a step-over short of an edge, or miss a narrow part, a lap along the area's edges comes last, at each level in roughing. Along a lap, a point is over the model if any of the four cells centred nearest is: on the model's outline, the cell it is in may not be, and a two-sided project's parting plane would hold the tool up there. Each lap goes round the whole edge, so ramps and short gaps in rest machining go on past its corners. Where a pass in linear roughing is too short to ramp down along, the tool ramps along an edge nearby and stays down to the pass. It still plunges without an edge long enough in reach where the tool may go as low, such as round an area smaller than that.
- **Offset and peel roughing** clear the tool-centre area directly: the cleared area at each level, inset by the radius, less what is outside the shapes. Growing the shapes by the radius first would let the centre into gaps and inward corners narrower than the tool.
- **Waterline** contours are cut at the area's edges. It still doesn't reach past the model with the margin and stock boundaries.
- **Moves between passes** stay down only when inside the area, straight or round one corner. Otherwise the tool retracts to the safe height: what is outside may be uncut stock, so being clear of the model isn't enough. Rest machining's gaps are joined only inside one stretch of a pass.
- **Tolerance:** the centre strays outside the area by no more than 0.02 mm, from flattened curves, offsets and Clipper2's rounding. The tests hold every strategy to it.
- **Other models** (ADR-0085): the warning goes by the area grown by the tool's radius, so a model in a hole the tool doesn't reach gives none. It is worked out in the worker, as combining detailed shapes on every document change would block the UI. The input therefore holds the footprints of the models within reach of the model's outline, and moving one of those computes the toolpath again.
- **Holding tabs** (ADR-0086): without any, the warning is left out only where the area can't cut anything free: the tool reaches neither the model's outline (or the stock's edge inside it) nor all the way round anything.

## Consequences

- Only the freeform part is machined in 3D. On that box, finishing the rim takes 3.9 m of feed moves instead of 18.4 m, none of them over the floor, which a pocket cuts. Toolpaths of the other boundaries are the same as before.
- The shapes don't follow the model when it moves, as with any drawing made from it (ADR-0094).
- Material up to a tool's radius past the edge is cut down to the model. Stock to be kept there needs a smaller area; an inside or offset setting stays open.
- A part without a flat face to outline it needs a drawn or imported shape. Finding freeform parts, and adding the 2D operations for the rest, stay open.
- Documents saved from now on don't open in releases before schema version 47.
