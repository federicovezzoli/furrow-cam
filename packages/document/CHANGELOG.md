# @furrow/document

## 0.33.0

### Minor Changes

- Waterline finishing has a new *Finish shallow areas* option, on when you pick waterline: after the contours, it adds passes a step-over apart on flat areas and gentle slopes, and it covers the margin or the whole stock too. Existing operations keep it off, so their toolpaths don't change. ([#711](https://github.com/federicovezzoli/furrow-cam/pull/711))

## 0.32.0

### Minor Changes

- 3D roughing and finishing can be limited to part of a model: select closed shapes, such as those from *Drawings from model*, and pick *Selected shapes* as what the operation clears or covers. The rest of the model can then be cut with pockets and profiles. ([#704](https://github.com/federicovezzoli/furrow-cam/pull/704))

## 0.31.0

### Minor Changes

- New pockets clear past their sides on the outline of an outside profile at least as deep, by the tool radius, so no thin skin is left between the two cuts. Turn it on or off with *Clear past open sides*; pockets in existing projects have it off and don't change. ([#697](https://github.com/federicovezzoli/furrow-cam/pull/697))

## 0.30.0

### Minor Changes

- Engravings can taper in and out along open paths (fluting): the groove ramps from the stock top down to its depth over a length from each end, and with a V-bit it widens and narrows with the depth. ([#681](https://github.com/federicovezzoli/furrow-cam/pull/681))

## 0.29.0

### Minor Changes

- A model's panel can now make a drawing of its flat levels, one layer per depth, and of its outline, so a 2.5D part imported as STL or STEP can be machined with pockets, profiles and drills instead of relief passes. Round holes come out as circles ready to drill. ([#667](https://github.com/federicovezzoli/furrow-cam/pull/667))

## 0.28.0

### Minor Changes

- Machines can now use the Marlin post-processor, for MPCNC and LowRider builds running Marlin. It follows Marlin's documentation and hasn't been tested on a Marlin machine yet. ([#639](https://github.com/federicovezzoli/furrow-cam/pull/639))

## 0.27.0

### Minor Changes

- Holding tabs are no longer only for two-sided projects: any project with a 3D model can turn them on, and on a one-sided job they stand up from the stock bottom so a model cut out all round stays held. A warning now says when such a model has none. ([#617](https://github.com/federicovezzoli/furrow-cam/pull/617))
- Projects can hold patterns: drawings whose cells are generated inside closed paths of another drawing, with their settings saved alongside so they stay editable. ([#627](https://github.com/federicovezzoli/furrow-cam/pull/627))

## 0.26.0

### Minor Changes

- Profile tabs and two-sided holding tabs can be full height: they keep the stock's whole thickness, which no pass cuts, whatever the depth. ([#609](https://github.com/federicovezzoli/furrow-cam/pull/609))

## 0.25.0

### Minor Changes

- Engravings can chamfer: with a V-bit, the new Chamfer position bevels the edges of a part and its holes to the width you set, cutting as deep as the bit's angle needs. ([#558](https://github.com/federicovezzoli/furrow-cam/pull/558))
- V-carves can start below the stock top, and *Make inlay* turns the selected closed paths into a V-carved pocket and a mirrored plug that fits it, with the pocket depth and glue gap you choose. ([#560](https://github.com/federicovezzoli/furrow-cam/pull/560))

## 0.24.0

### Minor Changes

- A profile's start point can have a plunge point: right after placing it on a closed path, click beside the part or on a pre-drilled hole. The tool then goes up and down only there and feeds straight to the start, so T-slot and dovetail cutters can cut profiles. Plunge points can't be used together with holding tabs. ([#550](https://github.com/federicovezzoli/furrow-cam/pull/550))

## 0.23.0

### Minor Changes

- Drawings, shapes and models can be hidden or locked, and the project remembers it. A hidden object isn't drawn or cut, and an operation that cuts one turns off until it is shown again; a locked one stays in view but can't be picked or moved. ([#542](https://github.com/federicovezzoli/furrow-cam/pull/542))

## 0.22.1

### Patch Changes

- The MCP server can make a project two-sided and set its flip axis, parting depth, line-up (locating pins or a fence corner) and holding tabs, so an AI assistant can plan a two-sided job from scratch. A list that is too short now says how many items it needs, not how many characters. ([#530](https://github.com/federicovezzoli/furrow-cam/pull/530))

## 0.22.0

### Minor Changes

- Projects now remember which of your machines they use, and offer to update their copy when you open them after editing that machine. ([#520](https://github.com/federicovezzoli/furrow-cam/pull/520))

## 0.21.0

### Minor Changes

- Place drill holes by clicking in the viewport, with the cursor snapping to corners, centres, segment midpoints and edges, so a hole no longer needs a point in the drawing. ([#483](https://github.com/federicovezzoli/furrow-cam/pull/483))

## 0.20.0

### Minor Changes

- Inside and outside profiles can overcut their sharp inside corners (dogbones), so a square tenon or insert fits without filing. Turn on *Corner overcuts*, choose the sharpest angle that gets one, and with *Edit overcuts* click one to leave that corner out. ([#462](https://github.com/federicovezzoli/furrow-cam/pull/462))

## 0.19.0

### Minor Changes

- Place start points on profiles and engravings in the viewport: a closed contour starts its cut there, and an open path is cut from that end on every pass instead of back and forth. ([#456](https://github.com/federicovezzoli/furrow-cam/pull/456))

## 0.18.0

### Minor Changes

- Machines can hold their X/Y and Z accelerations, and with them the machining time estimate accounts for speeding up, slowing down and corners, so relief finishing and other jobs with many short moves are no longer badly underestimated. Without them, the estimate says it is a lower bound. ([#440](https://github.com/federicovezzoli/furrow-cam/pull/440))

## 0.17.0

### Minor Changes

- A model can now sit below the stock top: set *Top below stock* in its properties to machine the whole relief deeper without stretching it, for example to recover a part or to leave a raised border. ([#436](https://github.com/federicovezzoli/furrow-cam/pull/436))
- Tapered ball-nose bits are a new bit type, described by their angle per side, tip diameter and flute length: 3D finishing and engraving cut with their real shape, ball tip and cone, so steep walls are no longer gouged in the preview. Projects that use them need this release to open. ([#430](https://github.com/federicovezzoli/furrow-cam/pull/430))

## 0.16.0

### Minor Changes

- A drawing's *Angle* field now shows how far the drawing is turned, follows the 90° buttons and mirroring, and turns the drawing to the angle you type; 0 brings it back to how it was imported. ([#406](https://github.com/federicovezzoli/furrow-cam/pull/406))
- Two-sided projects without a spoilboard to drill into can line the turned-over stock up by a corner pushed into a fence corner instead of on pins. The G-code says which corner to push into the fences and the stock size the two sides depend on, so it can be measured first. ([#391](https://github.com/federicovezzoli/furrow-cam/pull/391))
- 3D finishing can now cover a margin around the model or the whole stock, like roughing, so the floor of a roughed margin is finished down to the model's bottom and the stock top beyond it is left alone. ([#402](https://github.com/federicovezzoli/furrow-cam/pull/402))
- Two-sided projects can have locating pins: set their diameter, their positions along the flip axis and whether their holes go through into the spoilboard or only into the stock, then drill them on the top side. The viewport shows the pins on both sides, and the bottom side's G-code says to turn the stock over onto them. ([#390](https://github.com/federicovezzoli/furrow-cam/pull/390))
- Pockets can clear outside their paths, down to the stock edge so the shape stays raised, or on the paths themselves, besides inside as before. ([#394](https://github.com/federicovezzoli/furrow-cam/pull/394))
- Two-sided projects can hold the part with tabs that the bottom side leaves at the parting depth, spread round each model and dragged along its outline. Each side now also cuts all of the model it can see, so models that aren't widest at the parting depth are cut without a skirt. ([#392](https://github.com/federicovezzoli/furrow-cam/pull/392))

## 0.15.0

### Minor Changes

- Projects can now hold uploaded fonts as files of their own, stored, exported and imported with the project like 3D models, in the web app, for guests and in the desktop app. Projects saved by this release can't be opened by older ones. ([#388](https://github.com/federicovezzoli/furrow-cam/pull/388))
- Text can run over several lines, each aligned on its own, with a line spacing and a letter spacing you can set. Projects saved by this release can't be opened by older ones. ([#381](https://github.com/federicovezzoli/furrow-cam/pull/381))

### Patch Changes

- Profiles, pockets, drilling, engraving and V-carving can cut the bottom side of a two-sided project, on the drawing as seen from below, and export with the bottom side's G-code. ([#380](https://github.com/federicovezzoli/furrow-cam/pull/380))

## 0.14.0

### Minor Changes

- Projects can now store text items, which keep their text, font, height and placement and machine like any drawing. Projects saved by this release can't be opened by older ones. ([#373](https://github.com/federicovezzoli/furrow-cam/pull/373))
- Projects can now record a two-sided setup, the axis the stock is turned over about and where the two sides part, and which side each operation cuts; existing projects open as one-sided. Turning it on in the workspace comes in a later release. ([#374](https://github.com/federicovezzoli/furrow-cam/pull/374))

## 0.13.1

### Patch Changes

- Project files store 3D models uncompressed, so saving a project with a large model no longer makes the desktop app stutter after each edit. ([#342](https://github.com/federicovezzoli/furrow-cam/pull/342))

## 0.13.0

### Minor Changes

- The step-over is now set on each pocket, drill, V-carve flat bottom and 3D roughing operation instead of on the bit, so operations with the same bit can use different step-overs. Existing projects keep the step-over their bits had. ([#335](https://github.com/federicovezzoli/furrow-cam/pull/335))

## 0.12.0

### Minor Changes

- A project can now hold several drawings: each SVG or DXF file you import is added as its own drawing, aligned to the stock at the XY zero. A project holds drawings or one STL model, not both. Existing projects open with their shapes as one drawing. ([#315](https://github.com/federicovezzoli/furrow-cam/pull/315))

## 0.11.0

### Minor Changes

- Toolpath and import warnings, file errors, export messages and form validation now appear in English, Italian, French or German. ([#305](https://github.com/federicovezzoli/furrow-cam/pull/305))
- The CAM workspace, including its operations, bit and machine forms, machine presets, simulator and guided tour, now appears in English, Italian, French or German. In Italian, French and German, number fields also accept a comma as the decimal point. ([#306](https://github.com/federicovezzoli/furrow-cam/pull/306))

### Patch Changes

- A project or saved version that can't be upgraded to this release now says why when opened in the desktop app or from a `.furrow` archive, as it already did on the web. ([#289](https://github.com/federicovezzoli/furrow-cam/pull/289))

## 0.10.0

### Minor Changes

- A model's border is now editable next to **Fit to stock** (10 mm by default, 0 to fit edge to edge), and the Position fields say more clearly that they move the model rather than set the border. ([#272](https://github.com/federicovezzoli/furrow-cam/pull/272))

## 0.9.0

### Minor Changes

- G-code now waits for the spindle to reach speed (`G4`) after starting it or raising its speed, before the bit moves. Machine profiles have a spin-up delay, 5 seconds by default, for existing machines and projects too; a manual spindle, switched on by hand, gets no wait. ([#264](https://github.com/federicovezzoli/furrow-cam/pull/264))

### Patch Changes

- Profiles, pockets and 3D roughing and finishing no longer take drill bits, which snap when moved sideways through the stock: the tool picker disables them, and new operations start with a bit that cuts sideways. A project saved with a drill bit on one of these operations still opens; the operation shows why it has no toolpath until you pick another bit, and G-code export refuses the project rather than leaving that operation out. ([#262](https://github.com/federicovezzoli/furrow-cam/pull/262))

## 0.8.0

### Minor Changes

- Operations can now use common bits from a built-in catalog (flat end mills in metric and imperial sizes, ball nose and V-bits), with cautious feeds for softwood and plywood. Editing a catalog bit saves your own copy to your library. ([#230](https://github.com/federicovezzoli/furrow-cam/pull/230))

## 0.7.1

### Patch Changes

- Importing a `.furrow` file no longer fails when only one of its saved versions uses a model larger than the server's STL size limit; models the project itself uses are still held to that limit. ([#203](https://github.com/federicovezzoli/furrow-cam/pull/203))

## 0.7.0

### Minor Changes

- Project files can now carry the project's saved versions, ready for the desktop app's `.furrow` files. Import also accepts `.furrow` files, bringing in the project without its versions. ([#192](https://github.com/federicovezzoli/furrow-cam/pull/192))
- Importing a file no longer adds a touch-off pad: tick **Touch-off pad** in the zero settings, and it is placed on the XY zero. The pad can have its own tool-change G-code, suggested from the machine's with its move put on the pad, and the viewport marks it with a dashed ring and a "Z touch-off" label instead of a disc that looked like the bit. ([#182](https://github.com/federicovezzoli/furrow-cam/pull/182))

## 0.6.0

### Minor Changes

- 3D finishing can cut waterline contours at constant height, which finish steep faces evenly, or one continuous spiral, besides parallel passes. ([#150](https://github.com/federicovezzoli/furrow-cam/pull/150))
- 3D roughing can clear the model plus a margin around it, leaving the stock top beyond it uncut so Z can be zeroed on it after a tool change. Imported models, and models fitted to the stock again, now leave a 10 mm border around them. ([#148](https://github.com/federicovezzoli/furrow-cam/pull/148))
- Projects zeroed on the stock top get a touch-off pad: a spot of the stock top that 3D operations never cut and 2D operations warn about, where the machine stops at each tool change so Z can be zeroed again. Its position and size are set with the zero point. ([#157](https://github.com/federicovezzoli/furrow-cam/pull/157))

## 0.5.0

### Minor Changes

- Projects can store 3D model files in S3-compatible storage, the groundwork for STL import. The privacy policy now lists Cloudflare R2, which stores those files in the European Union. ([#122](https://github.com/federicovezzoli/furrow-cam/pull/122))
- Projects with 3D models now export as a single `.furrow.zip` file holding the project and its STL meshes, and import back from it; projects without models still export as `.furrow.json`. ([#135](https://github.com/federicovezzoli/furrow-cam/pull/135))
- Finish STL models with 3D parallel passes at any angle, with step-over, one-way or zig-zag direction and stock to leave, then preview, simulate and export them to G-code like other operations. Long toolpaths show their progress and can be cancelled. ([#129](https://github.com/federicovezzoli/furrow-cam/pull/129))
- 3D roughing and finishing can now cut only the material the operations before them left, so a smaller bit only works where a larger one couldn't reach, without cutting air. ([#136](https://github.com/federicovezzoli/furrow-cam/pull/136))
- Rough out STL models in Z levels with the pocket clearing strategies, leaving stock for finishing, across the model's outline or the whole stock, with a step-over of their own if needed. Changing an operation's strategy or another choice no longer shows its old toolpath while the new one computes. ([#131](https://github.com/federicovezzoli/furrow-cam/pull/131))
- Import STL models (binary or ASCII) into a project, turn, size and position them on the stock, and see them in the viewport as they will be cut from the top. Instances can limit an STL file's size and triangle count. ([#124](https://github.com/federicovezzoli/furrow-cam/pull/124))

### Patch Changes

- Models keep their proportions: resizing one scales its depth too, and a model deeper than the stock is no longer squashed to fit but cut off at the stock's bottom. ([#131](https://github.com/federicovezzoli/furrow-cam/pull/131))

## 0.4.0

### Minor Changes

- [#102](https://github.com/federicovezzoli/furrow-cam/pull/102) [`eb7b875`](https://github.com/federicovezzoli/furrow-cam/commit/eb7b875b9b01c5ee60da1b1795a130513acb3a11) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add an engrave operation (PRD-0001 R21): it follows every selected path on the line, open and closed, or the closed ones inside or outside the line with the tool centre half the groove's width away, so one edge of the groove is on the line (open paths are then skipped with a warning). It cuts to a depth in passes no deeper than the tool's step-down, with an optional ramp in. With a V-bit the line width can be typed instead of the depth, converted from the bit's angle and tip diameter, and a depth past the cone is warned about. V-bits, ball and flat end mills can engrave; drill bits can't. New engravings start on the line, with the first V-bit in the library, 1 mm deep. Documents move to schema version 5 with no changes to existing data. `@furrow/document` adds `EngraveParams`, `EngraveOperation` and `canEngrave`; `@furrow/cam-core` adds `engraveToolpath`, `contourToolpath` (the profile toolpath with an explicit tool-centre offset, which profiles and engravings share), `grooveWidth`, `vBitLineWidth`, `vBitDepthForWidth`, `vBitConeDepth` and `exceedsVBitCone`. The profile's warning for skipped open paths now reads "inside and outside cuts need closed paths".

- [#92](https://github.com/federicovezzoli/furrow-cam/pull/92) [`f328969`](https://github.com/federicovezzoli/furrow-cam/commit/f32896993f837f894efa8b8aee9b4d9bec1d2f4f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Pocket clearing strategies (PRD-0001 R20). `PocketParams.strategy` is `{ type: "offset" }` (today's rings from the centre out), `{ type: "linear", angle }` with an angle of 0, 90, 45 or −45 degrees, or `{ type: "peel", start }` starting from the `centre`, the `inside` (the pocket's single island) or the `outside` (the outer wall). Document schema version 4: the migration gives existing pockets offset clearing, and new pockets start with it. Linear clearing cuts a lap around every wall and island on each level, then zig-zag passes one step-over apart from lap to lap, linked along the lap when the link stays between neighbouring passes, so passes are entered at depth. Peel clearing grows the cleared area a step-over at a time from a starting cut (a helix one step-over across the point furthest from the walls, or a full lap along the island or the outer wall), cutting only what each step adds, so the tool never cuts wider than the step-over after the starting cut; a pocket without exactly one island gets no toolpath and the warning "Peel from the island needs exactly one island." Allowance, finish pass, ramping and retract minimisation work as before for every strategy, and so does the direction, except for linear passes, which alternate it: there it applies to the laps and the finish pass. Between passes the tool also stays at depth over what it has cut: along the lap it is on for linear, through the area every earlier step has cleared for peel. The pocket form gains a strategy picker with the angle or the start. `@furrow/cam-core` adds `simplify` to the geometry adapter.

- [#108](https://github.com/federicovezzoli/furrow-cam/pull/108) [`c37461f`](https://github.com/federicovezzoli/furrow-cam/commit/c37461f8e309bebc17b358d464d260eaa35b933e) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add a V-carve operation (PRD-0001 R16): a V-bit follows the medial axis of the selected closed paths, as deep at each point as its angle and tip need to reach the nearest edge, so corners are carved right into and wider parts go deeper. Islands, such as the middle of an O, stay standing. It goes no deeper than the operation's maximum depth or the bit's cone, in passes no deeper than the bit's step-down, and feeds back along the groove it already cut between passes instead of retracting. Without a flat bottom, parts wider than the bit reaches at the maximum depth are carved along the axis only, with a warning. With one, a flat end mill clears them flat at that depth first, and the V-bit then carves their walls. The G-code cuts the two as separate steps with a tool change between them (ADR-0026). The preview shades V-carve toolpaths darker the deeper they go and draws the clearing moves in the end mill's colour, and the simulation cuts them with the end mill. The simulation's grid now has six cells across the narrowest groove rather than the smallest tool: a V-bit's groove a quarter of the way down its deepest cut, a ball end mill's chord at its depth. Each move only sweeps as far as the tool reaches below the stock top, so V-carves and shallow V-bit engravings show their shape instead of a few coarse cells. New V-carves go as deep as the bit's cone, but no deeper than half the stock. Documents move to schema version 6 with no changes to existing data.
  
  `@furrow/document` adds `VCarveParams`, `VCarveOperation`, `canVCarve`, `canClearFlatBottom` and `clearingTool`. `@furrow/cam-core` adds `vcarveToolpath` and `clearPocket` (a pocket of polygons), an optional `clearing` move list on `Toolpath`, and `feedColors` on `ToolpathLines` (`shadeDepth` option); `smallestDiameter` is replaced by `smallestCutWidth`. `medialAxis` no longer returns the specks that graded sampling grows at each step of a drawn edge (rounded coordinates, dense polylines), which V-carving cut as hundreds of separate runs, each with a plunge and a retract; a tiny piece within 0.01 mm of the rest of the axis, such as the tip of a very sharp corner, is joined to it instead. `@furrow/post` adds `postSteps`, which splits each operation into one step per tool.

## 0.3.0

### Minor Changes

- [#73](https://github.com/federicovezzoli/furrow-cam/pull/73) [`bcfc0e3`](https://github.com/federicovezzoli/furrow-cam/commit/bcfc0e31f382495aeac322f79137adbe1f69f211) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Entry clearance in machine profiles. Machines have an `entryClearance`: the height above the stock top where rapids down stop and feeding starts, from 0 up to `safeZ`, 1 mm by default (`DEFAULT_ENTRY_CLEARANCE` in `@furrow/document`). Existing machines and, through a document schema v3 migration, machine snapshots keep what toolpaths used before: 1 mm, capped at their safe Z. The machine form has an "Entry clearance (above stock)" field and the machines table a column for it. In `@furrow/cam-core`, `ToolpathInput` and the profile, pocket and drill options take `entryClearance`, from the project's machine or the default without one; `ToolpathBuilder` takes it next to `safeZ` and caps it there. Only rapids down use it: pockets on their first pass and bores between rings now cross uncut stock at the retract height instead of just above it. `ENTRY_CLEARANCE` is removed.

- [#81](https://github.com/federicovezzoli/furrow-cam/pull/81) [`2315823`](https://github.com/federicovezzoli/furrow-cam/commit/23158238f910388fce08bbf046583611ed4ef879) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Machine presets (PRD-0004). `@furrow/document` adds `MACHINE_PRESETS`, a catalog of popular hobby routers whose values all come from official documentation with their sources: V1 Engineering LowRider v4 and MPCNC Primo (build-to-size, with V1 Engineering's Jackpot G-code), Maslow 4, Sienci LongMill MK2 (12x30, 30x30, 48x30) and SainSmart Genmitsu 3018 REX and PROVer V2. Values no official source states are asked of the user, and conflicting official values resolve to the most conservative one. It also adds `presetMachine`, `presetName`, `askedFields` and `NEW_MACHINE_DEFAULTS`. The New machine page offers "Start from a preset" (grouped by maker, searchable), showing the preset's firmware, notes, what to fill in and its sources, then pre-filling the form, or "Start from scratch". The projects page points users without a machine there.

- [#72](https://github.com/federicovezzoli/furrow-cam/pull/72) [`abf54ba`](https://github.com/federicovezzoli/furrow-cam/commit/abf54ba52f541274a4c33631c17ca3e24492382f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Select paths by clicking in the viewport, and cut single paths of a shape ([#54](https://github.com/federicovezzoli/furrow-cam/issues/54), ADR-0018). Operations now reference `targets: [{ shapeId, paths }]` (`paths` the indices of the shape's paths, ascending, or `null` for all of them) instead of `shapeIds`, in project document schema v2; v1 documents migrate to whole-shape targets. Toolpaths are generated from the targeted paths only, so an outline and its holes imported as one element can be profiled and drilled separately. In the top view, clicking a path selects it, Ctrl/Cmd/Shift+click toggles it and clicking outside every path clears the selection; the path under the cursor is highlighted. A path is picked when its line is within 6 pixels of the cursor, or else by being the innermost closed path around it. Selecting a shape in the Geometry pane selects all its paths, and a shape with only some selected shows how many. **Select inside** in the Geometry pane adds every closed path inside the area the selected ones enclose (even-odd, as pockets read it), of any shape, so a pocket's islands are selected in one click. Drill points are picked by the cross they are drawn as. **Add …** and **Use selected** use the selected paths, and the operation's shape list says how many of a shape's paths it cuts. `@furrow/document` adds `normalizeTargets`; `@furrow/cam-core` adds `targetedShapes`, `pickablePaths`, `pathAt`, `pathKey`, `closedPathsInside` and `containmentIn`.

## 0.2.0

### Minor Changes

- [#53](https://github.com/federicovezzoli/furrow-cam/pull/53) [`bca37a9`](https://github.com/federicovezzoli/furrow-cam/commit/bca37a99f77a889384ad5d3dddc8f2c34bf5b0ba) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Drill operation. A drill operation's params are a `depth` (of the tool tip below the stock top) and `peck`. Holes are single-point paths and closed paths a circle fits within 0.1 mm on the diameter (every point of the outline within 0.05 mm of one radius), so circles exported as polygons or Béziers, like OpenSCAD's 36-gons, count while coarse polygons don't; a hole's size is the circle through its farthest points. The tool plunges into points and the circles it fits: straight to depth at its plunge rate, or with pecking in equal pecks no deeper than its step-down, retracting to just above the stock after each. An end mill bores larger circles with climb helices no steeper than its plunge angle (along the chords) and no more than its step-down per turn, each ending with a full turn at depth, in rings from the inside out no further apart than its step-over when the hole is over twice its diameter; a ring shorter than the tool radius is plunged a step-down at a time with a turn at each depth instead; a drill bit skips them, and circles smaller than the tool are skipped, with a warning. Holes are ordered to shorten travel: nearest neighbour from the hole nearest the stock's bottom-left corner, then 2-opt. Drills and end mills can drill, V-bits can't (`canDrill`). In the Operations pane, "Add drill" creates one with the default tool (or the first that can drill), through the stock and pecking; the Properties panel edits its depth and pecking. `@furrow/cam-core` adds `drillToolpath`, `drillOrder`, `DRILL_DIAMETER_TOLERANCE` and `arcStep`.

- [#60](https://github.com/federicovezzoli/furrow-cam/pull/60) [`921cb07`](https://github.com/federicovezzoli/furrow-cam/commit/921cb07a6c9de23107e0f5457734e1441fb35e6b) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - GRBL post-processor and G-code export ([#26](https://github.com/federicovezzoli/furrow-cam/issues/26)). `@furrow/post` defines the `PostProcessor` interface and a registry (`POST_PROCESSORS`) for further dialects, and `exportGcode` turns a project's enabled operations into a GRBL program: millimetres and absolute coordinates measured from the work origin (every stock anchor, custom zeros and both Z zeros), feeds limited per axis to the machine's maximums and spindle speeds kept in its range (both with warnings), `M3` without `S` for manual spindles, the spindle started only after retracting to the safe height, a pause for tool changes between different bits that asks for Z to be zeroed again, and the machine's custom program start, program end, operation start and tool change blocks copied verbatim in place of the defaults, with the modes written again after them. Enabled operations left out for having no toolpath are reported. The workspace's G-code button downloads the program as a `.gcode` file, computed in a Web Worker. `projectFileName` takes an optional extension, and the test fixtures are exported as `@furrow/document/fixtures`.

- [#48](https://github.com/federicovezzoli/furrow-cam/pull/48) [`99a60af`](https://github.com/federicovezzoli/furrow-cam/commit/99a60af86f8f8226b1f8ba76bea17afb5eb9c49d) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Holding tabs on profiles. A profile's `tabs` (or `null`) hold a width, a height above the final depth and explicit positions; each tab goes to the nearest closed contour, where the depth passes and finish pass that would cut below the tab top rise straight up over it and come back down (ramping at the plunge angle when ramping is on), and no contour starts on a tab. In the Properties panel, "Holding tabs" adds four per contour; tabs can be placed again per contour or by spacing, and are drawn in the viewport as the material they leave (the tab's width along the contour, the tool's slot across, the tab's height up from the final depth). Edit them in the top view: click a contour to add one, drag one to move it along the contours, click one to remove it. `@furrow/cam-core` adds `autoTabPositions`, `closedLoops`, `nearestOnLoops` and `tabFrame`.

- [#33](https://github.com/federicovezzoli/furrow-cam/pull/33) [`51e0cd4`](https://github.com/federicovezzoli/furrow-cam/commit/51e0cd4d95c71d9f74ca428a336627cf7ed54919) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add machine profiles: `Machine` table and migration, server actions to list, create, update and delete the signed-in user's machines (validated with the shared `Machine` schema), and a `/machines` page with a create/edit form. A machine has a work area, maximum feeds, a safe Z, a post-processor (GRBL) and a spindle speed range, or none for a manual spindle. It can also hold custom G-code for the program start, program end, operation start and tool change; a filled-in block replaces the post-processor's default at that point, copied verbatim. Projects will store a snapshot of their machine, so editing or deleting a machine never changes existing projects. Spindle speeds (machines and bits) are now capped at 100,000 RPM, and `Machine` rejects unknown keys like the rest of the project document; read database rows with `machineFields`.

- [#45](https://github.com/federicovezzoli/furrow-cam/pull/45) [`a38cae2`](https://github.com/federicovezzoli/furrow-cam/commit/a38cae2ad90e497d267d523e9f474b588d08d9f0) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Tools have a plunge angle: the steepest angle at which the bit may ramp into the material, from 1° to 90° (90° plunges straight down, drills always do). New tools default to 3°; existing ones keep 90°.

- [#52](https://github.com/federicovezzoli/furrow-cam/pull/52) [`ea50706`](https://github.com/federicovezzoli/furrow-cam/commit/ea507062530f1c671e7d798df4c339d6dfed6114) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Pocket operation: clears the area inside closed paths with concentric offsets at the tool's step-over and step-down, from the centre out, leaving islands (nested paths) standing, with extra rings when the step-over is over half the diameter. `PocketParams` holds the direction (climb or conventional), depth, wall allowance, an optional full-depth finish pass on the walls and islands (cut once everything inside them is cleared; necks and slots too narrow for the clearing rings get depth passes of their own), and ramp entry along the ring at the tool's plunge angle. Between rings and depth passes the tool stays down inside the cleared pocket, and only retracts to the safe height when it leaves one. In the workspace, "Add pocket" creates one from the selected shapes and the Properties panel edits its params. "Ramp in" is disabled for tools with a 90° plunge angle, profiles included. `@furrow/cam-core` adds `pocketToolpath`.

- [#45](https://github.com/federicovezzoli/furrow-cam/pull/45) [`a38cae2`](https://github.com/federicovezzoli/furrow-cam/commit/a38cae2ad90e497d267d523e9f474b588d08d9f0) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Profile toolpaths: inside, outside or on the line, in depth passes from the tool's step-down, climb or conventional, with an allowance and finish pass, a tangent lead-in and ramp entry. The workspace computes toolpaths of enabled operations in a Web Worker.

- [#29](https://github.com/federicovezzoli/furrow-cam/pull/29) [`4ef3212`](https://github.com/federicovezzoli/furrow-cam/commit/4ef3212b7d2e39e4464c5450a004a94af041548d) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Define project document schema v1 (stock origin, machine snapshot, geometry with line/arc/cubic segments, operation envelope with tool snapshot), shared `Tool` and `Machine` schemas, `createProjectDocument()` and `parseProjectDocument()` with a versioned migration chain.

- [#35](https://github.com/federicovezzoli/furrow-cam/pull/35) [`d3c98e7`](https://github.com/federicovezzoli/furrow-cam/commit/d3c98e7dabf99a1fad1bc592f4050ca9fdf873eb) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Export and import projects as files. Each row on `/projects` has an export button that downloads the project document, upgraded to the current schema version, as `<name>.furrow.json`; "Import file…" creates a new project from such a file, named after it. Imported files are upgraded and validated with `parseProjectDocument`, with clear errors for files that aren't projects, aren't valid or were saved by a newer version (also shown when opening such a stored project). `@furrow/document` adds `PROJECT_FILE_EXTENSION`, `projectFileName`, `projectNameFromFileName` and `ProjectDocumentTooNewError`, now thrown by `migrateProjectDocument` for documents from a newer release.

- [#31](https://github.com/federicovezzoli/furrow-cam/pull/31) [`6c780c9`](https://github.com/federicovezzoli/furrow-cam/commit/6c780c9a782ecc3c4d79e17e726ddfe3659a1499) Thanks [@github-actions](https://github.com/apps/github-actions)! - Add a required `color` (`#rrggbb`) to the `Tool` schema, so tool snapshots in operations keep the colour used for their toolpaths.

- [#59](https://github.com/federicovezzoli/furrow-cam/pull/59) [`1b80f39`](https://github.com/federicovezzoli/furrow-cam/commit/1b80f394baf70e2a915c0f8cae6976943350c5ee) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Zero point model (ADR-0016). The stock's `xyOrigin` is now `{ anchor }`, with one of 9 stock anchors (`StockAnchor`: corners, edge midpoints and centre), or `{ anchor: "custom", x, y }` in millimetres from the stock's bottom-left corner, which may lie outside the stock. Documents with the old `"bottom_left"` and `"center"` strings still load and are normalised. `stockOffset` and `stockBounds` handle every anchor and custom zeros, anchors following the stock when it is resized; `@furrow/cam-core` adds `xyOriginPosition`, and `stockBox` needs only the stock's size. The viewport's origin marker follows the zero; the grid reaches it when it lies outside the stock (getting coarser past 1000 lines per axis), and Fit frames it too.

## 0.1.0

### Minor Changes

- [`8a216ca`](https://github.com/federicovezzoli/furrow-cam/commit/8a216ca33f3310d54db1d8236c435f7a870b6e06) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Initial monorepo scaffold: Next.js app, project document schema, unit helpers and empty post-processor package.
