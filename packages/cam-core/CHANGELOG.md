# @furrow/cam-core

## 0.32.0

### Minor Changes

- Drawings from model now draws the bottom side in two-sided projects: with the bottom side in view, the faces looking down become levels measured from the bottom face, ready for bottom-side pockets, profiles and drilling. The MCP tool `drawings_from_model` takes an optional `side`. ([#742](https://github.com/federicovezzoli/furrow-cam/pull/742))
- Terrain from a map can now flatten everything below an altitude you choose, so lakes and coasts come out as a flat surface on the base instead of a carved floor. The MCP server's terrain import takes the same altitude. ([#739](https://github.com/federicovezzoli/furrow-cam/pull/739))

### Patch Changes

- Move the geometry kernel to Clipper2 3.0.0 (`clipper2-ts`). Contours can start at a different point or run in a different order, and relief roughing rings follow the model's nearly flat concave corners more closely, so exported programs change slightly. Peel clearing still never cuts wider than the step-over, through a neck too. ([`2d51dd4`](https://github.com/federicovezzoli/furrow-cam/commit/2d51dd4079237651f7135d76489fa2fb2cfa4ba6))
- Waterline finishing computes about four times faster, and its progress bar now moves steadily and can be cancelled at any time instead of seeming stuck. ([#745](https://github.com/federicovezzoli/furrow-cam/pull/745))
- Waterline finishing with *Finish shallow areas* on and the model boundary now ends with a lap round the model's outline, as it already did round shapes. A steep face running down to the outline no longer keeps a ridge where the last contour stopped short of the edge: on a 45° ramp with a 3 mm ball and a 30% step-over, up to 0.57 mm is left at the low edge instead of 0.99 mm, less than parallel passes leave. Waterline with filling off, within shapes, a margin or the whole stock, and parallel and spiral finishing are unchanged (ADR-0102). ([`c5d3aea`](https://github.com/federicovezzoli/furrow-cam/commit/c5d3aeac292bfae41a6b325b13927c0c342faf18))

## 0.31.1

### Patch Changes

- Move the geometry kernel to Clipper2 3.0.0 (`clipper2-ts`). Contours can start at a different point or run in a different order, and relief roughing rings follow the model's nearly flat concave corners more closely, so exported programs change slightly. Peel clearing still never cuts wider than the step-over, through a neck too. ([`2d51dd4`](https://github.com/federicovezzoli/furrow-cam/commit/2d51dd4079237651f7135d76489fa2fb2cfa4ba6))
- Waterline finishing with *Finish shallow areas* on and the model boundary now ends with a lap round the model's outline, as it already did round shapes. A steep face running down to the outline no longer keeps a ridge where the last contour stopped short of the edge: on a 45° ramp with a 3 mm ball and a 30% step-over, up to 0.57 mm is left at the low edge instead of 0.99 mm, less than parallel passes leave. Waterline with filling off, within shapes, a margin or the whole stock, and parallel and spiral finishing are unchanged (ADR-0102). ([`c5d3aea`](https://github.com/federicovezzoli/furrow-cam/commit/c5d3aeac292bfae41a6b325b13927c0c342faf18))

## 0.31.0

### Minor Changes

- Waterline finishing has a new *Finish shallow areas* option, on when you pick waterline: after the contours, it adds passes a step-over apart on flat areas and gentle slopes, and it covers the margin or the whole stock too. Existing operations keep it off, so their toolpaths don't change. ([#711](https://github.com/federicovezzoli/furrow-cam/pull/711))

### Patch Changes

- On a two-sided project's bottom side, models are now drawn as seen from below, showing their real underside instead of their top surface turned over. ([#727](https://github.com/federicovezzoli/furrow-cam/pull/727))
- Ramps into the stock along a short path now descend at the tool's plunge angle instead of running up to twice as far at the plunge rate. ([#726](https://github.com/federicovezzoli/furrow-cam/pull/726))
- Updated dependencies: @furrow/document@0.33.0

## 0.30.0

### Minor Changes

- 3D roughing and finishing can be limited to part of a model: select closed shapes, such as those from *Drawings from model*, and pick *Selected shapes* as what the operation clears or covers. The rest of the model can then be cut with pockets and profiles. ([#704](https://github.com/federicovezzoli/furrow-cam/pull/704))

### Patch Changes

- Updated dependencies: @furrow/document@0.32.0

## 0.29.0

### Minor Changes

- New pockets clear past their sides on the outline of an outside profile at least as deep, by the tool radius, so no thin skin is left between the two cuts. Turn it on or off with *Clear past open sides*; pockets in existing projects have it off and don't change. ([#697](https://github.com/federicovezzoli/furrow-cam/pull/697))

### Patch Changes

- Updated dependencies: @furrow/document@0.31.0

## 0.28.0

### Minor Changes

- Engravings can taper in and out along open paths (fluting): the groove ramps from the stock top down to its depth over a length from each end, and with a V-bit it widens and narrows with the depth. ([#681](https://github.com/federicovezzoli/furrow-cam/pull/681))

### Patch Changes

- Updated dependencies: @furrow/document@0.30.0

## 0.27.1

### Patch Changes

- Drawings from a model with finely curved sides no longer leave the project unable to save: the outline no longer keeps points too close together for a drawing. ([#677](https://github.com/federicovezzoli/furrow-cam/pull/677))
- Importing an STL that is far smaller than any part, or far larger than the stock, now warns that it may have been exported in inches or metres, and says what size it would then be. ([#678](https://github.com/federicovezzoli/furrow-cam/pull/678))

## 0.27.0

### Minor Changes

- A model's panel can now make a drawing of its flat levels, one layer per depth, and of its outline, so a 2.5D part imported as STL or STEP can be machined with pockets, profiles and drills instead of relief passes. Round holes come out as circles ready to drill. ([#667](https://github.com/federicovezzoli/furrow-cam/pull/667))

### Patch Changes

- Updated dependencies: @furrow/document@0.29.0

## 0.26.1

### Patch Changes

- Updated dependencies: @furrow/document@0.28.0

## 0.26.0

### Minor Changes

- Holding tabs are no longer only for two-sided projects: any project with a 3D model can turn them on, and on a one-sided job they stand up from the stock bottom so a model cut out all round stays held. A warning now says when such a model has none. ([#617](https://github.com/federicovezzoli/furrow-cam/pull/617))
- A pattern generator fills closed shapes with 18 kinds of cells (grids, bricks, honeycomb, circles, lines, waves, herringbone, fish scales, Voronoi cells and more), cut at the shape's outline and leaving its holes empty. ([#627](https://github.com/federicovezzoli/furrow-cam/pull/627))

### Patch Changes

- Select closed paths of a drawing and choose **Pattern** to fill them with one of 18 patterns. The pattern's settings stay editable, it follows its boundary when the drawing is moved, turned, mirrored or resized, and it can be converted to a plain drawing. ([#628](https://github.com/federicovezzoli/furrow-cam/pull/628))
- The tab count next to *Place*, for profile tabs and holding tabs, now shows how many tabs each contour or model has, instead of always starting at 4. ([#619](https://github.com/federicovezzoli/furrow-cam/pull/619))
- Updated dependencies: @furrow/document@0.27.0

## 0.25.0

### Minor Changes

- Profile tabs and two-sided holding tabs can be full height: they keep the stock's whole thickness, which no pass cuts, whatever the depth. ([#609](https://github.com/federicovezzoli/furrow-cam/pull/609))

### Patch Changes

- Holding tabs in a two-sided project are now drawn all the way to the model's surface, as they are cut, instead of stopping at the model's bounding box. ([#611](https://github.com/federicovezzoli/furrow-cam/pull/611))
- Linear pocket clearing no longer cuts a full-width slot on the far side of an island: after the laps, each pass now runs beside one already cut, within the step-over. ([#605](https://github.com/federicovezzoli/furrow-cam/pull/605))
- Profiles now move over tabs faster: the tool rapids up out of the slot at each tab, across full-height tabs, and back down through the air the earlier passes cleared, plunging only the last of the way. ([#613](https://github.com/federicovezzoli/furrow-cam/pull/613))
- Updated dependencies: @furrow/document@0.26.0

## 0.24.0

### Minor Changes

- A project can now hold several 3D models: import as many STL or STEP files, terrains and image reliefs as you need. A 3D operation warns when it would cut into another model. ([#599](https://github.com/federicovezzoli/furrow-cam/pull/599))

## 0.23.1

### Patch Changes

- V-bit and ball-end operations near the locating pins no longer warn that they cut the pins when only the wider part of the tool, above the pins, passes over them. ([#587](https://github.com/federicovezzoli/furrow-cam/pull/587))
- Profile, pocket and engrave operations now warn how many closed paths they skip as too small for the tool, even when other paths are cut, so a hole narrower than the bit no longer goes missing without a word. ([#589](https://github.com/federicovezzoli/furrow-cam/pull/589))

## 0.23.0

### Minor Changes

- Engravings can chamfer: with a V-bit, the new Chamfer position bevels the edges of a part and its holes to the width you set, cutting as deep as the bit's angle needs. ([#558](https://github.com/federicovezzoli/furrow-cam/pull/558))
- Make a relief model from a greyscale image with *Relief from image*: pick a PNG, JPEG or WebP, choose its width, relief height, base and smoothing, and invert it for a lithophane. It becomes the project's model, or downloads as an STL, like a terrain. ([#559](https://github.com/federicovezzoli/furrow-cam/pull/559))
- V-carves can start below the stock top, and *Make inlay* turns the selected closed paths into a V-carved pocket and a mirrored plug that fits it, with the pocket depth and glue gap you choose. ([#560](https://github.com/federicovezzoli/furrow-cam/pull/560))

### Patch Changes

- Updated dependencies: @furrow/document@0.25.0

## 0.22.0

### Minor Changes

- A profile's start point can have a plunge point: right after placing it on a closed path, click beside the part or on a pre-drilled hole. The tool then goes up and down only there and feeds straight to the start, so T-slot and dovetail cutters can cut profiles. Plunge points can't be used together with holding tabs. ([#550](https://github.com/federicovezzoli/furrow-cam/pull/550))

### Patch Changes

- AI assistants can now make a terrain through the MCP server: give an area around coordinates or a map link, and the relief becomes the project's model, as with *Terrain from a map* in the app. This tool downloads only the area's elevation tiles from Mapterhorn; every other tool stays offline. ([#548](https://github.com/federicovezzoli/furrow-cam/pull/548))
- Updated dependencies: @furrow/document@0.24.0

## 0.21.0

### Minor Changes

- Drawings, shapes and models can be hidden or locked, and the project remembers it. A hidden object isn't drawn or cut, and an operation that cuts one turns off until it is shown again; a locked one stays in view but can't be picked or moved. ([#542](https://github.com/federicovezzoli/furrow-cam/pull/542))
- Drawings and their paths can be selected in the 3D view too, as in the top view. Esc steps back: it stops picking the zero or editing, leaves a drawing you entered, then clears the selection. ([#545](https://github.com/federicovezzoli/furrow-cam/pull/545))

### Patch Changes

- Updated dependencies: @furrow/document@0.23.0

## 0.20.1

### Patch Changes

- Updated dependencies: @furrow/document@0.22.1

## 0.20.0

### Minor Changes

- The CAM core can turn elevation map tiles of an area into a closed relief model, the groundwork for making terrain models from a map. ([#510](https://github.com/federicovezzoli/furrow-cam/pull/510))

### Patch Changes

- Make a relief model from a map with *Terrain*: draw a rectangle, circle, ellipse or freehand area, choose the model's size, exaggeration and base, and generate it. The terrain becomes the project's model at the size chosen, centred on the stock, and machines like any imported STL. ([#513](https://github.com/federicovezzoli/furrow-cam/pull/513))
- Updated dependencies: @furrow/document@0.22.0

## 0.19.0

### Minor Changes

- Place drill holes by clicking in the viewport, with the cursor snapping to corners, centres, segment midpoints and edges, so a hole no longer needs a point in the drawing. ([#483](https://github.com/federicovezzoli/furrow-cam/pull/483))

### Patch Changes

- Updated dependencies: @furrow/document@0.21.0

## 0.18.0

### Minor Changes

- Inside and outside profiles can overcut their sharp inside corners (dogbones), so a square tenon or insert fits without filing. Turn on *Corner overcuts*, choose the sharpest angle that gets one, and with *Edit overcuts* click one to leave that corner out. ([#462](https://github.com/federicovezzoli/furrow-cam/pull/462))

### Patch Changes

- Updated dependencies: @furrow/document@0.20.0

## 0.17.0

### Minor Changes

- Place start points on profiles and engravings in the viewport: a closed contour starts its cut there, and an open path is cut from that end on every pass instead of back and forth. ([#456](https://github.com/federicovezzoli/furrow-cam/pull/456))

### Patch Changes

- Updated dependencies: @furrow/document@0.19.0

## 0.16.1

### Patch Changes

- Updated dependencies: @furrow/document@0.18.0

## 0.16.0

### Minor Changes

- A model can now sit below the stock top: set *Top below stock* in its properties to machine the whole relief deeper without stretching it, for example to recover a part or to leave a raised border. ([#436](https://github.com/federicovezzoli/furrow-cam/pull/436))
- 3D finishing goes straight down steep faces instead of in tiny steps, and 3D finishing and roughing merge their moves within 0.02 mm, so G-code for steep reliefs is much smaller and runs smoothly at the programmed feed. ([#438](https://github.com/federicovezzoli/furrow-cam/pull/438))
- Tapered ball-nose bits are a new bit type, described by their angle per side, tip diameter and flute length: 3D finishing and engraving cut with their real shape, ball tip and cone, so steep walls are no longer gouged in the preview. Projects that use them need this release to open. ([#430](https://github.com/federicovezzoli/furrow-cam/pull/430))
- Operations that cut where a locating pin goes now warn, so the end mill doesn't run into the pins once the stock is turned over. ([#414](https://github.com/federicovezzoli/furrow-cam/pull/414))

### Patch Changes

- 3D finishing no longer cuts slightly into a steep face that rises right up to the edge of a wall the tool then drops off. ([#441](https://github.com/federicovezzoli/furrow-cam/pull/441))
- Updated dependencies: @furrow/document@0.17.0

## 0.15.0

### Minor Changes

- Two-sided projects without a spoilboard to drill into can line the turned-over stock up by a corner pushed into a fence corner instead of on pins. The G-code says which corner to push into the fences and the stock size the two sides depend on, so it can be measured first. ([#391](https://github.com/federicovezzoli/furrow-cam/pull/391))
- 3D finishing can now cover a margin around the model or the whole stock, like roughing, so the floor of a roughed margin is finished down to the model's bottom and the stock top beyond it is left alone. ([#402](https://github.com/federicovezzoli/furrow-cam/pull/402))
- Two-sided projects can have locating pins: set their diameter, their positions along the flip axis and whether their holes go through into the spoilboard or only into the stock, then drill them on the top side. The viewport shows the pins on both sides, and the bottom side's G-code says to turn the stock over onto them. ([#390](https://github.com/federicovezzoli/furrow-cam/pull/390))
- Pockets can clear outside their paths, down to the stock edge so the shape stays raised, or on the paths themselves, besides inside as before. ([#394](https://github.com/federicovezzoli/furrow-cam/pull/394))
- Two-sided projects can hold the part with tabs that the bottom side leaves at the parting depth, spread round each model and dragged along its outline. Each side now also cuts all of the model it can see, so models that aren't widest at the parting depth are cut without a skirt. ([#392](https://github.com/federicovezzoli/furrow-cam/pull/392))
- Projects can be made two-sided in the project properties, choosing the axis the stock is turned over about and the parting depth. A Top / Bottom switch in the viewport shows each side, and the bottom side's simulation starts from the stock the top side leaves, turned over. Operations show their side, and new ones go on the side in view. ([#383](https://github.com/federicovezzoli/furrow-cam/pull/383))

### Patch Changes

- The simulator now plays back both sides of a two-sided project: switch to the bottom side to watch its operations cut the stock the top side left, turned over. ([#403](https://github.com/federicovezzoli/furrow-cam/pull/403))
- Updated dependencies: @furrow/document@0.16.0

## 0.14.0

### Minor Changes

- Profiles, pockets, drilling, engraving and V-carving can cut the bottom side of a two-sided project, on the drawing as seen from below, and export with the bottom side's G-code. ([#380](https://github.com/federicovezzoli/furrow-cam/pull/380))
- Text can run over several lines, each aligned on its own, with a line spacing and a letter spacing you can set. Projects saved by this release can't be opened by older ones. ([#381](https://github.com/federicovezzoli/furrow-cam/pull/381))
- Upload your own TTF, OTF or WOFF font into a project from the text panel, marking it single-stroke for engraving if it is, and use it for any text in the project. ([#389](https://github.com/federicovezzoli/furrow-cam/pull/389))

### Patch Changes

- Updated dependencies: @furrow/document@0.15.0

## 0.13.0

### Minor Changes

- 3D roughing and finishing can cut the bottom side of a two-sided project, on the model as seen from below, and each side stops at the parting plane. G-code export covers the top side only until each side gets its own file. ([#376](https://github.com/federicovezzoli/furrow-cam/pull/376))
- Text can now be laid out from TTF, OTF and WOFF fonts into outlines that profiles, pockets, engravings and V-carves machine, with kerning, overlapping script letters merged, and single-stroke fonts kept as open strokes for engraving. ([#375](https://github.com/federicovezzoli/furrow-cam/pull/375))
- Projects can now store text items, which keep their text, font, height and placement and machine like any drawing. Projects saved by this release can't be opened by older ones. ([#373](https://github.com/federicovezzoli/furrow-cam/pull/373))
- Projects can now record a two-sided setup, the axis the stock is turned over about and where the two sides part, and which side each operation cuts; existing projects open as one-sided. Turning it on in the workspace comes in a later release. ([#374](https://github.com/federicovezzoli/furrow-cam/pull/374))

### Patch Changes

- Adds the four open-licence fonts text will use, JetBrains Mono, Arvo, Pacifico and the single-stroke Relief SingleLine, with their licences, and lays single-stroke TrueType fonts out as open strokes, without a line closing each one. ([#377](https://github.com/federicovezzoli/furrow-cam/pull/377))
- Updated dependencies: @furrow/document@0.14.0

## 0.12.1

### Patch Changes

- Updated dependencies: @furrow/document@0.13.1

## 0.12.0

### Minor Changes

- The step-over is now set on each pocket, drill, V-carve flat bottom and 3D roughing operation instead of on the bit, so operations with the same bit can use different step-overs. Existing projects keep the step-over their bits had. ([#335](https://github.com/federicovezzoli/furrow-cam/pull/335))

### Patch Changes

- Updated dependencies: @furrow/document@0.13.0

## 0.11.0

### Minor Changes

- Clicking a drawing's shape now also shows the drawing's properties over the viewport, where you can set its width or height (it keeps its proportions), fit it to the stock with a border, or remove it. Profile tabs placed on its paths move with it. A new drawing now lands its border in from the zero's anchor. The selected drawing is shaded in the viewport, and selected paths have a faint outline so they stand out on the stock. ([#316](https://github.com/federicovezzoli/furrow-cam/pull/316))
- You can mirror a drawing left to right or top to bottom, and turn it by 90° steps or by any angle, from its properties. It stays in place at the zero's anchor, and profile tabs on its paths turn with it. ([#318](https://github.com/federicovezzoli/furrow-cam/pull/318))
- A project can now hold several drawings: each SVG or DXF file you import is added as its own drawing, aligned to the stock at the XY zero. A project holds drawings or one STL model, not both. Existing projects open with their shapes as one drawing. ([#315](https://github.com/federicovezzoli/furrow-cam/pull/315))

### Patch Changes

- Updated dependencies: @furrow/document@0.12.0

## 0.10.0

### Minor Changes

- Toolpath and import warnings, file errors, export messages and form validation now appear in English, Italian, French or German. ([#305](https://github.com/federicovezzoli/furrow-cam/pull/305))

### Patch Changes

- A profile with a finish pass whose roughing passes bridge a narrow notch now cuts only that notch in depth passes and still finishes the whole contour in one full-depth lap, instead of re-cutting the entire contour in depth passes. ([#290](https://github.com/federicovezzoli/furrow-cam/pull/290))
- Updated dependencies: @furrow/document@0.11.0

## 0.9.0

### Minor Changes

- A model's border is now editable next to **Fit to stock** (10 mm by default, 0 to fit edge to edge), and the Position fields say more clearly that they move the model rather than set the border. ([#272](https://github.com/federicovezzoli/furrow-cam/pull/272))

### Patch Changes

- Rest roughing with a margin or stock boundary now sees the stock left all the way to the edge of its area, so it clears its whole margin a step down at a time instead of skipping part of it or cutting into full-height stock in one go. ([#271](https://github.com/federicovezzoli/furrow-cam/pull/271))
- Updated dependencies: @furrow/document@0.10.0

## 0.8.4

### Patch Changes

- Profiles, pockets and 3D roughing and finishing no longer take drill bits, which snap when moved sideways through the stock: the tool picker disables them, and new operations start with a bit that cuts sideways. A project saved with a drill bit on one of these operations still opens; the operation shows why it has no toolpath until you pick another bit, and G-code export refuses the project rather than leaving that operation out. ([#262](https://github.com/federicovezzoli/furrow-cam/pull/262))
- A profile's finish pass no longer cuts a full-depth slot through a notch or narrow neck the depth passes couldn't enter (such as a finger-joint slot just wider than the bit); that contour is cut in depth passes instead. ([#260](https://github.com/federicovezzoli/furrow-cam/pull/260))
- Updated dependencies: @furrow/document@0.9.0

## 0.8.3

### Patch Changes

- Pocket clearing no longer feeds through a tab or island at depth when a linking move runs along a wall line and passes the tab's corners exactly; it retracts instead. ([#257](https://github.com/federicovezzoli/furrow-cam/pull/257))
- Drawings with quadratic curves (SVG `Q`/`T` commands, degree-2 DXF splines) now have correct bounds, so they line up exactly with their stock anchor instead of overhanging it. ([#258](https://github.com/federicovezzoli/furrow-cam/pull/258))
- Ramping into a short open path (a profile or engrave on a short line or polyline) now ramps back and forth along the path, instead of plunging at the cutting feed rate or cutting straight back across it. ([#259](https://github.com/federicovezzoli/furrow-cam/pull/259))
- SVG import now skips elements hidden through a stylesheet, such as a hidden layer in Illustrator's default export (`.st0{display:none}`), and shapes with `visibility: hidden`. It warns when a stylesheet hides elements with rules it can't apply. ([#261](https://github.com/federicovezzoli/furrow-cam/pull/261))

## 0.8.2

### Patch Changes

- Updated dependencies: @furrow/document@0.8.0

## 0.8.1

### Patch Changes

- Updated dependencies: @furrow/document@0.7.1

## 0.8.0

### Minor Changes

- Importing a file no longer adds a touch-off pad: tick **Touch-off pad** in the zero settings, and it is placed on the XY zero. The pad can have its own tool-change G-code, suggested from the machine's with its move put on the pad, and the viewport marks it with a dashed ring and a "Z touch-off" label instead of a disc that looked like the bit. ([#182](https://github.com/federicovezzoli/furrow-cam/pull/182))

### Patch Changes

- The touch-off pad now moves with the design when the stock is resized or the XY zero changes anchor, and stays on the stock instead of being left past its edge. ([#182](https://github.com/federicovezzoli/furrow-cam/pull/182))
- Updated dependencies: @furrow/document@0.7.0

## 0.7.0

### Minor Changes

- Play back the cut move by move: the new Simulate button next to Export G-code opens the project's simulator, where the stock is cut as the tool advances, drawn with its real shape, with the toolpath drawn behind it and a timeline to play, pause, change speed, scrub and jump between operations. ([#173](https://github.com/federicovezzoli/furrow-cam/pull/173))

### Patch Changes

- The simulated stock is sharper: twice the resolution, flat floors and crisp walls, so cuts made with a flat end mill look like they will on the machine. ([#174](https://github.com/federicovezzoli/furrow-cam/pull/174))

## 0.6.0

### Minor Changes

- 3D finishing can cut waterline contours at constant height, which finish steep faces evenly, or one continuous spiral, besides parallel passes. ([#150](https://github.com/federicovezzoli/furrow-cam/pull/150))
- 3D roughing can clear the model plus a margin around it, leaving the stock top beyond it uncut so Z can be zeroed on it after a tool change. Imported models, and models fitted to the stock again, now leave a 10 mm border around them. ([#148](https://github.com/federicovezzoli/furrow-cam/pull/148))
- Projects zeroed on the stock top get a touch-off pad: a spot of the stock top that 3D operations never cut and 2D operations warn about, where the machine stops at each tool change so Z can be zeroed again. Its position and size are set with the zero point. ([#157](https://github.com/federicovezzoli/furrow-cam/pull/157))

### Patch Changes

- Drilling recognises large circles exported as coarse polygons, such as the 24-gons of Inkscape's R12 DXF, as holes: an outline may now stray from its circle by 1% of the radius when that is more than 0.1 mm. ([#161](https://github.com/federicovezzoli/furrow-cam/pull/161))
- 3D finishing passes no longer nick the top edge of a wall a flat end mill drops off: they follow the tool down the wall instead of cutting straight across it. ([#156](https://github.com/federicovezzoli/furrow-cam/pull/156))
- Profiles with tabs now drop straight back down after each tab, even with ramping on, instead of sloping down over the next segment and leaving a wedge of stock behind the tab. Ramping still applies when entering the cut. ([#160](https://github.com/federicovezzoli/furrow-cam/pull/160))
- Updated dependencies: @furrow/document@0.6.0

## 0.5.0

### Minor Changes

- Finish STL models with 3D parallel passes at any angle, with step-over, one-way or zig-zag direction and stock to leave, then preview, simulate and export them to G-code like other operations. Long toolpaths show their progress and can be cancelled. ([#129](https://github.com/federicovezzoli/furrow-cam/pull/129))
- 3D roughing and finishing can now cut only the material the operations before them left, so a smaller bit only works where a larger one couldn't reach, without cutting air. ([#136](https://github.com/federicovezzoli/furrow-cam/pull/136))
- Rough out STL models in Z levels with the pocket clearing strategies, leaving stock for finishing, across the model's outline or the whole stock, with a step-over of their own if needed. Changing an operation's strategy or another choice no longer shows its old toolpath while the new one computes. ([#131](https://github.com/federicovezzoli/furrow-cam/pull/131))
- Import STL models (binary or ASCII) into a project, turn, size and position them on the stock, and see them in the viewport as they will be cut from the top. Instances can limit an STL file's size and triangle count. ([#124](https://github.com/federicovezzoli/furrow-cam/pull/124))

### Patch Changes

- Models keep their proportions: resizing one scales its depth too, and a model deeper than the stock is no longer squashed to fit but cut off at the stock's bottom. ([#131](https://github.com/federicovezzoli/furrow-cam/pull/131))
- Updated dependencies: @furrow/document@0.5.0

## 0.4.0

### Minor Changes

- [#98](https://github.com/federicovezzoli/furrow-cam/pull/98) [`cc7ae78`](https://github.com/federicovezzoli/furrow-cam/commit/cc7ae785bdfd27dc7a20fba74779275fedd4999b) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - The imported drawing is aligned to the stock at the XY zero's anchor (ADR-0022). Importing a file places the drawing's bounding box on the stock at the current anchor (at the bottom-left corner for a custom zero), whatever its origin in the file, and choosing an anchor re-aligns it, moving the profiles' tab positions with it, as one undo step; choosing the current anchor aligns a drawing that isn't. Resizing the stock moves the drawing with an anchored zero, so an aligned drawing stays aligned. Setting a custom zero leaves the drawing where it is, and so does resizing the stock under one. Snapping to a shape's bounding box uses its exact bounds. A project holds one imported file for now: Import is disabled while it has shapes. SVG files with no page size are no longer moved onto y = 0 and no longer warn about it. `@furrow/cam-core` adds `pathBounds`, `shapesBounds`, `anchorPoint`, `anchorAlignment`, `alignShapes`, `xyOriginShift`, `translatePoint`, `translatePath`, `translateShape` and `translateShapes`.

- [#102](https://github.com/federicovezzoli/furrow-cam/pull/102) [`eb7b875`](https://github.com/federicovezzoli/furrow-cam/commit/eb7b875b9b01c5ee60da1b1795a130513acb3a11) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add an engrave operation (PRD-0001 R21): it follows every selected path on the line, open and closed, or the closed ones inside or outside the line with the tool centre half the groove's width away, so one edge of the groove is on the line (open paths are then skipped with a warning). It cuts to a depth in passes no deeper than the tool's step-down, with an optional ramp in. With a V-bit the line width can be typed instead of the depth, converted from the bit's angle and tip diameter, and a depth past the cone is warned about. V-bits, ball and flat end mills can engrave; drill bits can't. New engravings start on the line, with the first V-bit in the library, 1 mm deep. Documents move to schema version 5 with no changes to existing data. `@furrow/document` adds `EngraveParams`, `EngraveOperation` and `canEngrave`; `@furrow/cam-core` adds `engraveToolpath`, `contourToolpath` (the profile toolpath with an explicit tool-centre offset, which profiles and engravings share), `grooveWidth`, `vBitLineWidth`, `vBitDepthForWidth`, `vBitConeDepth` and `exceedsVBitCone`. The profile's warning for skipped open paths now reads "inside and outside cuts need closed paths".

- [#106](https://github.com/federicovezzoli/furrow-cam/pull/106) [`d94bb85`](https://github.com/federicovezzoli/furrow-cam/commit/d94bb8589fcf968d9171ede3c540de3c678c4e51) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add `medialAxis` (ADR-0025): the medial axis of an area as branches of points with the distance to the nearest edge at each, for V-carving. It samples the boundary every 0.2 mm by default and builds the axis from the Voronoi vertices of the samples (Delaunator), reaching into sharp convex corners at radius 0 and dropping the spurs that flattened curves would otherwise grow.

- [#92](https://github.com/federicovezzoli/furrow-cam/pull/92) [`f328969`](https://github.com/federicovezzoli/furrow-cam/commit/f32896993f837f894efa8b8aee9b4d9bec1d2f4f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Pocket clearing strategies (PRD-0001 R20). `PocketParams.strategy` is `{ type: "offset" }` (today's rings from the centre out), `{ type: "linear", angle }` with an angle of 0, 90, 45 or −45 degrees, or `{ type: "peel", start }` starting from the `centre`, the `inside` (the pocket's single island) or the `outside` (the outer wall). Document schema version 4: the migration gives existing pockets offset clearing, and new pockets start with it. Linear clearing cuts a lap around every wall and island on each level, then zig-zag passes one step-over apart from lap to lap, linked along the lap when the link stays between neighbouring passes, so passes are entered at depth. Peel clearing grows the cleared area a step-over at a time from a starting cut (a helix one step-over across the point furthest from the walls, or a full lap along the island or the outer wall), cutting only what each step adds, so the tool never cuts wider than the step-over after the starting cut; a pocket without exactly one island gets no toolpath and the warning "Peel from the island needs exactly one island." Allowance, finish pass, ramping and retract minimisation work as before for every strategy, and so does the direction, except for linear passes, which alternate it: there it applies to the laps and the finish pass. Between passes the tool also stays at depth over what it has cut: along the lap it is on for linear, through the area every earlier step has cleared for peel. The pocket form gains a strategy picker with the angle or the start. `@furrow/cam-core` adds `simplify` to the geometry adapter.

- [#108](https://github.com/federicovezzoli/furrow-cam/pull/108) [`c37461f`](https://github.com/federicovezzoli/furrow-cam/commit/c37461f8e309bebc17b358d464d260eaa35b933e) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add a V-carve operation (PRD-0001 R16): a V-bit follows the medial axis of the selected closed paths, as deep at each point as its angle and tip need to reach the nearest edge, so corners are carved right into and wider parts go deeper. Islands, such as the middle of an O, stay standing. It goes no deeper than the operation's maximum depth or the bit's cone, in passes no deeper than the bit's step-down, and feeds back along the groove it already cut between passes instead of retracting. Without a flat bottom, parts wider than the bit reaches at the maximum depth are carved along the axis only, with a warning. With one, a flat end mill clears them flat at that depth first, and the V-bit then carves their walls. The G-code cuts the two as separate steps with a tool change between them (ADR-0026). The preview shades V-carve toolpaths darker the deeper they go and draws the clearing moves in the end mill's colour, and the simulation cuts them with the end mill. The simulation's grid now has six cells across the narrowest groove rather than the smallest tool: a V-bit's groove a quarter of the way down its deepest cut, a ball end mill's chord at its depth. Each move only sweeps as far as the tool reaches below the stock top, so V-carves and shallow V-bit engravings show their shape instead of a few coarse cells. New V-carves go as deep as the bit's cone, but no deeper than half the stock. Documents move to schema version 6 with no changes to existing data.
  
  `@furrow/document` adds `VCarveParams`, `VCarveOperation`, `canVCarve`, `canClearFlatBottom` and `clearingTool`. `@furrow/cam-core` adds `vcarveToolpath` and `clearPocket` (a pocket of polygons), an optional `clearing` move list on `Toolpath`, and `feedColors` on `ToolpathLines` (`shadeDepth` option); `smallestDiameter` is replaced by `smallestCutWidth`. `medialAxis` no longer returns the specks that graded sampling grows at each step of a drawn edge (rounded coordinates, dense polylines), which V-carving cut as hundreds of separate runs, each with a plunge and a retract; a tiny piece within 0.01 mm of the rest of the axis, such as the tip of a very sharp corner, is joined to it instead. `@furrow/post` adds `postSteps`, which splits each operation into one step per tool.

### Patch Changes

- Updated dependencies [[`eb7b875`](https://github.com/federicovezzoli/furrow-cam/commit/eb7b875b9b01c5ee60da1b1795a130513acb3a11), [`f328969`](https://github.com/federicovezzoli/furrow-cam/commit/f32896993f837f894efa8b8aee9b4d9bec1d2f4f), [`c37461f`](https://github.com/federicovezzoli/furrow-cam/commit/c37461f8e309bebc17b358d464d260eaa35b933e)]:
  - @furrow/document@0.4.0

## 0.3.0

### Minor Changes

- [#71](https://github.com/federicovezzoli/furrow-cam/pull/71) [`6a41b05`](https://github.com/federicovezzoli/furrow-cam/commit/6a41b05ab4404433e91abd63f83095bd7f51d7fd) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Import DXF files into the project geometry: lines, arcs, circles, polylines with bulges (old and lightweight), ellipses, splines, points and block references (with scale, rotation and arrays), keeping layer names and the drawing's coordinates, so DXF (0, 0) is the stock's bottom-left corner. `$INSUNITS` sets the units, and the user picks millimetres or inches on import when the file has none. Open entities on a layer whose ends meet are joined into one path, closed when it loops back, so outlines exported as separate lines and arcs can be profiled and pocketed. Circles and arcs stay arcs; ellipses and splines become cubics, exactly for splines up to degree 3 and within 0.001 mm otherwise. Entities with extrusion −Z are mirrored as DXF specifies; tilted ones, text, dimensions, hatches, solids, paper space and layers that are off or frozen are skipped with a warning, and binary DXF is refused. Files before AutoCAD 2007 are decoded with their code page. `@furrow/cam-core` adds `parseDxf`, `importDxf`, `dxfNeedsUnits`, `dxfUnitScale` and `DxfImportError`.

- [#73](https://github.com/federicovezzoli/furrow-cam/pull/73) [`bcfc0e3`](https://github.com/federicovezzoli/furrow-cam/commit/bcfc0e31f382495aeac322f79137adbe1f69f211) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Entry clearance in machine profiles. Machines have an `entryClearance`: the height above the stock top where rapids down stop and feeding starts, from 0 up to `safeZ`, 1 mm by default (`DEFAULT_ENTRY_CLEARANCE` in `@furrow/document`). Existing machines and, through a document schema v3 migration, machine snapshots keep what toolpaths used before: 1 mm, capped at their safe Z. The machine form has an "Entry clearance (above stock)" field and the machines table a column for it. In `@furrow/cam-core`, `ToolpathInput` and the profile, pocket and drill options take `entryClearance`, from the project's machine or the default without one; `ToolpathBuilder` takes it next to `safeZ` and caps it there. Only rapids down use it: pockets on their first pass and bores between rings now cross uncut stock at the retract height instead of just above it. `ENTRY_CLEARANCE` is removed.

- [#74](https://github.com/federicovezzoli/furrow-cam/pull/74) [`0d7829b`](https://github.com/federicovezzoli/furrow-cam/commit/0d7829b880820ab9c59ade81e0757428d35ee73d) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Simulate material removal (PRD-0001 R10, ADR-0019): a new group in the viewport toolbar holds a toggle that shows the stock as it will look after cutting in place of the stock box, with the toolpaths still drawn over it, and a button that shows or hides every operation's toolpath at once (the Operations pane still does it per operation). The simulation is a heightmap over the stock with six cells across the smallest tool in use, capped at 2048 × 4096 cells (fewer on devices whose textures can't hold them). Each move of every enabled operation, rapids included, sweeps its tool's shape across it (flat for end mills and drills, a hemisphere for ball end mills, a cone over the tip for V-bits), exactly along ramps. It runs in its own Web Worker whenever the toolpaths or the stock change while it is shown, and is drawn as one instanced surface lifted from a float texture, with walls down to the stock bottom and cuts darker the deeper they go. While toolpaths recompute or it simulates, the last result stays with a "Simulating…" note, and operations whose toolpath failed are named as not simulated. Turning on tab editing or zero picking turns it off. `@furrow/cam-core` adds `simulateCuts`, `heightmapGrid`, `cutterProfile`, `smallestDiameter`, `heightmapBuffers`, `CELLS_PER_DIAMETER` and `MAX_HEIGHTMAP_CELLS`.

- [#72](https://github.com/federicovezzoli/furrow-cam/pull/72) [`abf54ba`](https://github.com/federicovezzoli/furrow-cam/commit/abf54ba52f541274a4c33631c17ca3e24492382f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Select paths by clicking in the viewport, and cut single paths of a shape ([#54](https://github.com/federicovezzoli/furrow-cam/issues/54), ADR-0018). Operations now reference `targets: [{ shapeId, paths }]` (`paths` the indices of the shape's paths, ascending, or `null` for all of them) instead of `shapeIds`, in project document schema v2; v1 documents migrate to whole-shape targets. Toolpaths are generated from the targeted paths only, so an outline and its holes imported as one element can be profiled and drilled separately. In the top view, clicking a path selects it, Ctrl/Cmd/Shift+click toggles it and clicking outside every path clears the selection; the path under the cursor is highlighted. A path is picked when its line is within 6 pixels of the cursor, or else by being the innermost closed path around it. Selecting a shape in the Geometry pane selects all its paths, and a shape with only some selected shows how many. **Select inside** in the Geometry pane adds every closed path inside the area the selected ones enclose (even-odd, as pockets read it), of any shape, so a pocket's islands are selected in one click. Drill points are picked by the cross they are drawn as. **Add …** and **Use selected** use the selected paths, and the operation's shape list says how many of a shape's paths it cuts. `@furrow/document` adds `normalizeTargets`; `@furrow/cam-core` adds `targetedShapes`, `pickablePaths`, `pathAt`, `pathKey`, `closedPathsInside` and `containmentIn`.

### Patch Changes

- [#72](https://github.com/federicovezzoli/furrow-cam/pull/72) [`abf54ba`](https://github.com/federicovezzoli/furrow-cam/commit/abf54ba52f541274a4c33631c17ca3e24492382f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - SVG import treats a subpath that ends where it started (within the 0.001 mm geometry tolerance) as closed, even without a `Z`, when it encloses an area; a path that goes there and back stays open. Editors such as Inkscape often write closed outlines this way, and profiles and pockets skipped them as open paths.
- Updated dependencies [[`bcfc0e3`](https://github.com/federicovezzoli/furrow-cam/commit/bcfc0e31f382495aeac322f79137adbe1f69f211), [`2315823`](https://github.com/federicovezzoli/furrow-cam/commit/23158238f910388fce08bbf046583611ed4ef879), [`abf54ba`](https://github.com/federicovezzoli/furrow-cam/commit/abf54ba52f541274a4c33631c17ca3e24492382f)]:
  - @furrow/document@0.3.0

## 0.2.0

### Minor Changes

- [#53](https://github.com/federicovezzoli/furrow-cam/pull/53) [`bca37a9`](https://github.com/federicovezzoli/furrow-cam/commit/bca37a99f77a889384ad5d3dddc8f2c34bf5b0ba) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Drill operation. A drill operation's params are a `depth` (of the tool tip below the stock top) and `peck`. Holes are single-point paths and closed paths a circle fits within 0.1 mm on the diameter (every point of the outline within 0.05 mm of one radius), so circles exported as polygons or Béziers, like OpenSCAD's 36-gons, count while coarse polygons don't; a hole's size is the circle through its farthest points. The tool plunges into points and the circles it fits: straight to depth at its plunge rate, or with pecking in equal pecks no deeper than its step-down, retracting to just above the stock after each. An end mill bores larger circles with climb helices no steeper than its plunge angle (along the chords) and no more than its step-down per turn, each ending with a full turn at depth, in rings from the inside out no further apart than its step-over when the hole is over twice its diameter; a ring shorter than the tool radius is plunged a step-down at a time with a turn at each depth instead; a drill bit skips them, and circles smaller than the tool are skipped, with a warning. Holes are ordered to shorten travel: nearest neighbour from the hole nearest the stock's bottom-left corner, then 2-opt. Drills and end mills can drill, V-bits can't (`canDrill`). In the Operations pane, "Add drill" creates one with the default tool (or the first that can drill), through the stock and pecking; the Properties panel edits its depth and pecking. `@furrow/cam-core` adds `drillToolpath`, `drillOrder`, `DRILL_DIAMETER_TOLERANCE` and `arcStep`.

- [#41](https://github.com/federicovezzoli/furrow-cam/pull/41) [`8cb9e68`](https://github.com/federicovezzoli/furrow-cam/commit/8cb9e684948872e7391d6bdc7a8bdaf37805c38f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add the geometry kernel adapter on Clipper2 (`clipper2-ts`, ADR-0015): `offset` (round, miter or square joins, arcs within 0.01 mm by default, input resolved with a fill rule so any winding gives counter-clockwise outer boundaries), `union`, `difference`, `intersection`, `nest` (groups rings into outer boundaries and holes by nesting, whatever their winding), `containment` (inside, outside or on the boundary) and `signedArea`, all on millimetre `[x, y]` rings at a precision of 0.0001 mm.

- [#48](https://github.com/federicovezzoli/furrow-cam/pull/48) [`99a60af`](https://github.com/federicovezzoli/furrow-cam/commit/99a60af86f8f8226b1f8ba76bea17afb5eb9c49d) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Holding tabs on profiles. A profile's `tabs` (or `null`) hold a width, a height above the final depth and explicit positions; each tab goes to the nearest closed contour, where the depth passes and finish pass that would cut below the tab top rise straight up over it and come back down (ramping at the plunge angle when ramping is on), and no contour starts on a tab. In the Properties panel, "Holding tabs" adds four per contour; tabs can be placed again per contour or by spacing, and are drawn in the viewport as the material they leave (the tab's width along the contour, the tool's slot across, the tab's height up from the final depth). Edit them in the top view: click a contour to add one, drag one to move it along the contours, click one to remove it. `@furrow/cam-core` adds `autoTabPositions`, `closedLoops`, `nearestOnLoops` and `tabFrame`.

- [#40](https://github.com/federicovezzoli/furrow-cam/pull/40) [`52e3b3a`](https://github.com/federicovezzoli/furrow-cam/commit/52e3b3a411ef391b712c84e394480e4ad17d1aa4) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add unit-aware number fields. Every numeric field accepts a number or a simple expression with an optional unit (`6.35`, `6.35mm`, `1/4in`, `1/4"`, `10/2`, `100 in/min`), steps with the arrow keys (Shift ×10, Alt ×0.1) and scrubs when its label is dragged sideways; counts and spindle speeds take whole numbers only. Values are stored in millimetres and shown in the project's units, which can now be switched between millimetres and inches in the workspace's Properties panel, next to the now editable stock size (a scrub, or an arrow key held down, is one undo step, and Escape cancels it). The tool and machine forms use the same fields, shown in millimetres. `@furrow/cam-core` gains `parseQuantity`, `formatQuantity`, `unitLabel`, `toInternal` and `fromInternal`, and exports `MM_PER_INCH`.

- [#52](https://github.com/federicovezzoli/furrow-cam/pull/52) [`ea50706`](https://github.com/federicovezzoli/furrow-cam/commit/ea507062530f1c671e7d798df4c339d6dfed6114) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Pocket operation: clears the area inside closed paths with concentric offsets at the tool's step-over and step-down, from the centre out, leaving islands (nested paths) standing, with extra rings when the step-over is over half the diameter. `PocketParams` holds the direction (climb or conventional), depth, wall allowance, an optional full-depth finish pass on the walls and islands (cut once everything inside them is cleared; necks and slots too narrow for the clearing rings get depth passes of their own), and ramp entry along the ring at the tool's plunge angle. Between rings and depth passes the tool stays down inside the cleared pocket, and only retracts to the safe height when it leaves one. In the workspace, "Add pocket" creates one from the selected shapes and the Properties panel edits its params. "Ramp in" is disabled for tools with a 90° plunge angle, profiles included. `@furrow/cam-core` adds `pocketToolpath`.

- [#45](https://github.com/federicovezzoli/furrow-cam/pull/45) [`a38cae2`](https://github.com/federicovezzoli/furrow-cam/commit/a38cae2ad90e497d267d523e9f474b588d08d9f0) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Profile toolpaths: inside, outside or on the line, in depth passes from the tool's step-down, climb or conventional, with an allowance and finish pass, a tangent lead-in and ramp entry. The workspace computes toolpaths of enabled operations in a Web Worker.

- [#42](https://github.com/federicovezzoli/furrow-cam/pull/42) [`294f207`](https://github.com/federicovezzoli/furrow-cam/commit/294f2074bdb2374344af654ed20d52b74b3ed395) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Import SVG files into the project geometry: paths, rects, circles, ellipses, lines, polylines and polygons, with transforms, `use` references and Inkscape, Illustrator and Affinity layer names. Sizes come from `width`/`height` and `viewBox`, and the user picks the DPI on import when the file's size is in pixels or missing, and the page's bottom-left corner lands on the stock's. Circles stay arcs and other curves stay cubics in the document, flattened at any tolerance for toolpaths; hidden elements are skipped, and text and images are reported.

- [#56](https://github.com/federicovezzoli/furrow-cam/pull/56) [`bbf6532`](https://github.com/federicovezzoli/furrow-cam/commit/bbf6532bc09ba1c6c1d73da613fb598d621b7e4f) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Preview toolpaths in the viewport (PRD-0001 R9): cutting moves are drawn solid in their tool's colour and rapids dashed in grey (dashes keep the same size on screen at any zoom), each operation in a few line-segment draw calls whose typed arrays are built in the toolpath worker and transferred without copying (ADR-0008), along with the warnings (the moves stay in the worker), so pockets with 100k+ segments stay smooth. While an operation recomputes, its last toolpath stays on screen, dimmed. In the top view, a circle the size of the hole marks each drilled hole, which would otherwise be invisible from above. An eye button in the Operations pane hides or shows each operation's toolpath. `@furrow/cam-core` gains `toolpathLines`, which turns a toolpath into feed and rapid segment positions, the distances that dash the rapids and, when asked for a hole radius, circles at the bottom of its straight plunges (pecks merged), and `toolpathLinesBuffers` for transferring them.

- [#39](https://github.com/federicovezzoli/furrow-cam/pull/39) [`0b8091c`](https://github.com/federicovezzoli/furrow-cam/commit/0b8091cc4b790b975be145d1376d5087a770538d) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Add the workspace viewport (ADR-0008): a three.js canvas, loaded only in the browser, showing the stock, a millimetre grid under it, the work origin and the imported geometry as lines, with selected and hovered shapes highlighted from the workspace store. All shapes are drawn in one call, with the selection and hover drawn over them. A toolbar switches between an orthographic top view (pan with the right or middle button, zoom to the cursor with the wheel) and a perspective orbit view, and fits the camera to the stock; each view keeps its camera when you switch away and back, and resizing the stock fits it again. Geometry is stored and drawn in stock coordinates, from the stock's bottom-left corner (ADR-0014), so changing the work origin moves only the origin marker and the grid, never the design. `@furrow/cam-core` gains `flattenPath`, which turns arcs and cubic Béziers into polylines within a chord tolerance (0.01 mm by default) and ends closed paths exactly on their start, and `stockOffset`, `stockBox` and `stockBounds`, which convert between stock and work coordinates.

- [#63](https://github.com/federicovezzoli/furrow-cam/pull/63) [`2f38be9`](https://github.com/federicovezzoli/furrow-cam/commit/2f38be9c783cbb090a052221907fe432b514a7c5) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Pick the XY zero in the viewport (PRD-0002 Z5, Z9). With a custom zero, **Pick in viewport** in the stock properties switches to the top view and enters pick mode (crosshair cursor; Esc or a right-click without dragging cancels). The cursor snaps within 10 pixels to the 9 stock anchors, shape vertices, arc centres, circle centres (closed paths drilling takes as circles, drawn as arcs, polygons or Béziers) and shape bounding-box corners and centres; the target is ringed and labelled with its kind and its X/Y from the stock's bottom-left corner in project units. Clicking puts the zero where shown, as one undo step, and leaves pick mode: on the anchor itself for a stock anchor, so it follows the stock when resized, otherwise on a custom zero (at the cursor where nothing is in reach). The snap follows the camera as it pans and zooms under a still cursor, and pick mode ends when the zero stops being custom (an undo, an anchor chosen). `@furrow/cam-core` adds `snapTargets`, `nearestSnapTarget` and `circleCenter`.

- [#59](https://github.com/federicovezzoli/furrow-cam/pull/59) [`1b80f39`](https://github.com/federicovezzoli/furrow-cam/commit/1b80f394baf70e2a915c0f8cae6976943350c5ee) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Zero point model (ADR-0016). The stock's `xyOrigin` is now `{ anchor }`, with one of 9 stock anchors (`StockAnchor`: corners, edge midpoints and centre), or `{ anchor: "custom", x, y }` in millimetres from the stock's bottom-left corner, which may lie outside the stock. Documents with the old `"bottom_left"` and `"center"` strings still load and are normalised. `stockOffset` and `stockBounds` handle every anchor and custom zeros, anchors following the stock when it is resized; `@furrow/cam-core` adds `xyOriginPosition`, and `stockBox` needs only the stock's size. The viewport's origin marker follows the zero; the grid reaches it when it lies outside the stock (getting coarser past 1000 lines per axis), and Fit frames it too.

### Patch Changes

- Updated dependencies [[`bca37a9`](https://github.com/federicovezzoli/furrow-cam/commit/bca37a99f77a889384ad5d3dddc8f2c34bf5b0ba), [`921cb07`](https://github.com/federicovezzoli/furrow-cam/commit/921cb07a6c9de23107e0f5457734e1441fb35e6b), [`99a60af`](https://github.com/federicovezzoli/furrow-cam/commit/99a60af86f8f8226b1f8ba76bea17afb5eb9c49d), [`51e0cd4`](https://github.com/federicovezzoli/furrow-cam/commit/51e0cd4d95c71d9f74ca428a336627cf7ed54919), [`a38cae2`](https://github.com/federicovezzoli/furrow-cam/commit/a38cae2ad90e497d267d523e9f474b588d08d9f0), [`ea50706`](https://github.com/federicovezzoli/furrow-cam/commit/ea507062530f1c671e7d798df4c339d6dfed6114), [`a38cae2`](https://github.com/federicovezzoli/furrow-cam/commit/a38cae2ad90e497d267d523e9f474b588d08d9f0), [`4ef3212`](https://github.com/federicovezzoli/furrow-cam/commit/4ef3212b7d2e39e4464c5450a004a94af041548d), [`d3c98e7`](https://github.com/federicovezzoli/furrow-cam/commit/d3c98e7dabf99a1fad1bc592f4050ca9fdf873eb), [`6c780c9`](https://github.com/federicovezzoli/furrow-cam/commit/6c780c9a782ecc3c4d79e17e726ddfe3659a1499), [`1b80f39`](https://github.com/federicovezzoli/furrow-cam/commit/1b80f394baf70e2a915c0f8cae6976943350c5ee)]:
  - @furrow/document@0.2.0

## 0.1.0

### Minor Changes

- [`8a216ca`](https://github.com/federicovezzoli/furrow-cam/commit/8a216ca33f3310d54db1d8236c435f7a870b6e06) Thanks [@federicovezzoli](https://github.com/federicovezzoli)! - Initial monorepo scaffold: Next.js app, project document schema, unit helpers and empty post-processor package.

### Patch Changes

- Updated dependencies [[`8a216ca`](https://github.com/federicovezzoli/furrow-cam/commit/8a216ca33f3310d54db1d8236c435f7a870b6e06)]:
  - @furrow/document@0.1.0
