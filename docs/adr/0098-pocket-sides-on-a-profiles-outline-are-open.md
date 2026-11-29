# ADR-0098: Pockets can clear past their sides on an outside profile's outline

- **Status:** Accepted
- **Date:** 2026-11-29
- **Deciders:** Federico Vezzoli
- **Related:** PRD-0001 (R7, R23), ADR-0004, ADR-0060, ADR-0094; issues #386, #665, #672

## Context

A recess open on the part's edge is drawn with a side on the part's outline, as "Drawings from model" (ADR-0094) always does. The pocket clears up to that line and the outside profile cuts from it outwards, so the two cuts meet with no overlap. A real cutter is pushed away from each wall by a few tenths of a millimetre, and a skin of material stays between them (0.7 mm on a real part). Each pocket is planned on its own and knows nothing of the profile.

## Options considered

1. **Always, with no setting.** Pros: nothing to find. Cons: what is past an outline isn't always scrap that can be cut: there may be a holding tab, a clamp, or a part without an outside profile. The G-code of existing projects, some already proven on a machine, would change unasked.
2. **A setting on each pocket.** Pros: an open side can be left alone, and existing pockets can keep their toolpaths. Cons: one more setting; off by default, it would be found only after the first spoiled part. One for the whole project couldn't leave out only the pocket next to a clamp.

Where to grow the pocket:

1. **Grow only the levels "Drawings from model" makes.** Cons: drawn SVG and DXF parts keep the skin.
2. **Grow the whole pocket and take the part away,** `closed ∪ (offset(closed) − part)`. Cons: it also grows a pocket in the scrap or across the outline, and one behind a wall thinner than the tool's radius.
3. **Grow only the sides on the outline.** Cons: those sides have to be found, within a tolerance.

## Decision

A setting on each pocket, growing only the sides on the outline:

- **The setting.** *Clear past open sides* (`pastOpenSides`), shown for `inside` pockets and in the MCP server's pocket settings. On for new pockets; off for existing ones, through the migration to document schema version 46. Off, a pocket ignores the profiles, so its toolpath is the one it had and changing a profile never recomputes it. How far past the side it clears is not a setting.
- **Which profiles.** The enabled `outside` profiles on the pocket's side of the stock, whatever their order, with the rings of each read even-odd as the profile reads them. One opens a pocket's sides only if it cuts at least as deep as the pocket, both counted down to the stock bottom at most: below a shallower one, the material past the outline is still there. The insides of all of them, shallower ones included, are never cleared into, so a neighbouring part nested close by is kept. A hole such a profile cuts out counts like its outline.
- **Which sides.** A side is open where a thin strip just outside the pocket is also just outside the part. The strip is twice the chord tolerance plus `GEOMETRY_TOLERANCE` wide (0.022 mm), since a curve split differently in the two paths is flattened differently. A place where a pocket only crosses or touches the outline leaves a speck of a strip, under ten times its width, and is left out.
- **How far.** The strips grow by the tool radius plus the allowance, less the part, and join the pocket's area. The clearing passes' tool centre then reaches the outline, its edge a radius past it. A slit between a side and the outline narrower than the strip is closed.
- **Finish laps** follow only the pocket's walls, so one is cut into stretches, each in the cutting direction. Where a part is nearer an open side than the allowance, clearing stops short of that side, so the lap runs there too, against that part. Each straight of a lap is kept whole if any of it is needed, so beside a slanted part it may run further than the allowance reaches.
- **Islands** inside the part don't change. Peeling from the island keeps its island even when it is a hole the profile cuts out, since it starts there. It needs one island per pocket: if growing leaves fewer pockets with exactly one, as when two close together grow into one past the edge, the whole operation is cleared as drawn. A pocket that had none or several as drawn doesn't count.
- **Where.** `toolpaths/pocket/open-sides.ts` in `@furrow/cam-core`. `ToolpathInput` gains `outlines`, part of `toolpathKey`, with a flag rather than the profile's depth. It holds only the shapes whose bounds come near the pocket's: the others cover nothing there, so leaving them out changes nothing, even-odd included.

## Consequences

- Pockets and profiles that share a line overlap, in drawn parts and parts from a model, unless turned off. The preview, simulation and G-code follow, since they come from the toolpath. Existing pockets keep their toolpaths, and the skin, until it is turned on.
- Documents saved from now on don't open in releases before schema version 46.
- Changing an outside profile's paths, or disabling it, recomputes the pockets near them on its side that have it on, not the others.
- Closing the slit can take material no thicker than the strip off the part, at a needle-sharp corner where a wall ends.
- A pocket tool whose radius is wider than the profile's cut also cuts into the scrap past it. Only outlines of outside profiles are protected there. A holding tab next to an open side is cut down to the pocket's depth, like the part beside it.
- Holes cut by an `inside` profile, and profiles on the line, don't open a pocket's sides. Nor is an opening cut by a separate `inside` profile taken out of the part around it, so a part nested in one counts as inside that part: its pockets' sides stay closed and keep the skin.
- Peeling from the island keeps the skin on the open sides of an operation that is cleared as drawn.
