# PRD-0005: STL relief machining

- **Status:** Partially shipped (open: S9, corner clean-up; S11, rest machining for 2D pockets)
- **Author:** Federico Vezzoli
- **Created:** 2026-10-15
- **Related:** PRD-0001, PRD-0003, ADR-0003, ADR-0004, ADR-0016, ADR-0019, ADR-0029, ADR-0030, ADR-0072

## Problem

Furrow CAM only machines 2D drawings (PRD-0001), which lists "3D surfacing / freeform models (STL, STEP)" as a non-goal. Hobby router owners also carve 3D reliefs: signs with raised lettering, topographic maps, bas-reliefs and decorative panels. These are usually downloaded or exported as STL meshes and cut from the top on a 3-axis machine. Today they need a second, often paid or desktop-only CAM for that, while the 2D parts of the same project stay in Furrow CAM.

## Users

- Hobbyists who carve reliefs from STL files they download or model (signs, maps, panels).
- Small shops that combine a relief with 2D cuts (a sign with a carved emblem and a profile cut-out).

## Goals

- A user can go from an STL relief to roughing and finishing G-code in a few minutes, in the same project and with the same tools and machines as their 2D work.
- Toolpaths for a typical relief compute in the browser fast enough to stay interactive (ADR-0030).
- Several operations, each with its own tool, can machine the same model.

## Non-goals

- Undercuts, overhangs, 4th axis. Flipping the stock to machine both sides is PRD-0011.
- OBJ, 3MF or other mesh and solid formats besides STL and STEP.
- Turning a STEP part's faces and holes into 2D drawings and operations.
- Editing the mesh (sculpting, repairing, boolean operations).
- Converting images or 2D drawings into reliefs (heightmap from a picture).
- A per-user storage quota under the freemium limits (PRD-0003); only the per-file limits below apply for now.

## Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| S1 | Import STL files, binary and ASCII, into a project. Files above **50 MB** or **2,000,000 triangles** are refused with a clear message; the operator can change both limits. STL has no units, so a file far smaller than a part (under 5 mm, likely inches or metres) or more than ten times the stock gets a warning; it is still imported at its size | Must |
| S1b | Import STEP files (`.step`, `.stp`) as models: the solids are turned into triangles in millimetres, within 0.05 mm of their surfaces, whatever unit the file uses, and the model then works like an STL. S1's limits apply to the file and to the mesh made from it (ADR-0072) | Should |
| S1c | A project holds several models, each placed and machined on its own; a 3D operation warns when it cuts into another visible model (ADR-0085) | Should |
| S2 | Place the model on the stock: it is imported at its size in the file, even past the stock's edges (ADR-0095); rotate it in 90° steps about each axis, scale it uniformly or fit it inside the stock less a border the user sets (10 mm by default, 0 for edge to edge), and set its depth into the stock and how far its top sits below the stock top (at it by default, ADR-0069). It is positioned relative to the zero point (ADR-0016) like the 2D drawing, and *Center on stock* centres it on the stock in X and Y, leaving its top and depth as they are | Must |
| S3 | The model is machined from the top only. The UI says that undercuts and overhangs are filled in, and shows the model as it will be cut | Must |
| S4 | **3D finishing:** parallel (raster) passes over the model with angle, stepover, cut direction (one-way or zig-zag) and stock to leave, covering the model's outline, a margin around it or the whole stock, as roughing does (ADR-0064). Works with every tool shape; ball end mills are the usual choice | Must |
| S5 | **3D roughing:** clears the material above the model in Z levels with the existing pocket clearing (PRD-0001 R20), leaving a set amount of stock for finishing. It clears the model's outline, the outline and a margin around it (leaving the stock top beyond it uncut, to zero Z on after a tool change), or the whole stock | Must |
| S6 | Toolpaths, the simulation (PRD-0001 R10) and G-code export work for 3D operations as for 2D ones, and a project can mix both | Must |
| S7 | Meshes are stored with the project, kept by its saved versions, and deleted with it. A project with meshes exports as one `.zip` file (document and meshes) and imports back from it; projects without meshes still export as `.furrow.json` | Must |
| S8 | **Rest machining:** an operation can start from the stock left by the operations before it, so a smaller tool only cuts where material remains | Should |
| S9 | Corner clean-up of the model's concave edges with a small tool | Could |
| S10 | Other finishing patterns: waterline (constant Z) and spiral. Waterline can also finish the shallow areas between its contours, with passes a step-over apart, and then covers the operation's boundary, lapping the model's outline with the model boundary (ADR-0101, ADR-0102) | Should |
| S11 | Rest machining for 2D pockets, reusing S8 | Could |
| S12 | 3D operations leave the touch-off pad, once the user turns it on, at the stock top (PRD-0002 Z11), so Z can be zeroed on it after the tool change between roughing and finishing | Should |
| S13 | Holding tabs on one-sided jobs: the user can turn on the holding tabs of PRD-0011 B5 without making the project two-sided. Each stands its thickness up from the stock bottom, so a model reaching the stock bottom stays held until the last pass. A warning when such a model has none | Should |
| S14 | **Drawings from a model:** one command makes a drawing of a model's flat, upward-facing levels, a layer per height, and of its outline, where the model lies, so a 2.5D part is machined with pockets, profiles and drills instead of relief passes. Round holes become circles a drill operation takes. A STEP model's faces are kept on import so a face counts as flat only if all of it is (ADR-0094) | Should |
| S15 | **Limited to shapes:** roughing and finishing, with every strategy, can cover only the part of the model that selected closed shapes enclose, such as a model's outline less a flat floor. The tool's centre reaches the area's edges, still follows the whole model, and moves between passes don't cut across what is outside (ADR-0099) | Should |

## User flow

1. In a project, the user imports `emblem.stl`. It appears at the size it was drawn, aligned at the zero inside a 10 mm border and past the stock's edges if it is larger, its top at the stock top.
2. They rotate it so the right face is up, set its width to 200 mm and its depth to 12 mm, and move the zero point.
3. They tick **Touch-off pad** in the zero section, which puts a pad on the XY zero, move it where the relief leaves stock top, then add a 3D roughing operation with a 6 mm flat end mill, leaving 0.5 mm of stock, and a 3D finishing operation with a 3 mm ball end mill at a 10% stepover. The pad stays uncut, and at the tool change the machine stops over it to zero Z.
4. They check the toolpaths and the simulation, then export the G-code.

## Success criteria

- A user carves a 200 × 150 mm relief from a downloaded STL on a GRBL machine with roughing and finishing passes, with no manual G-code edits.
- Finishing a 300 × 200 mm relief with a 3 mm ball end mill computes in under 10 s in the browser on a recent laptop.

## Open questions

None.

## Changelog

- 2026-10-15: initial draft (#101)
- 2026-10-17: S2 fits models inside a border, S5 clears a margin around the model (#146, ADR-0038)
- 2026-10-17: S10 (waterline and spiral finishing) moves up to Should and is built (#130, ADR-0039)
- 2026-10-17: S12, the touch-off pad (#147, ADR-0041)
- 2026-10-17: S12 and the user flow: the touch-off pad is turned on by the user, not added on import (#178, ADR-0043)
- 2026-10-19: S2's border is set by the user per model (#183, ADR-0038)
- 2026-10-23: flipping the stock moves to PRD-0011 (two-sided machining)
- 2026-11-01: S2 can sink the model below the stock top (#434, ADR-0069)
- 2026-11-01: S1b, STEP import, no longer a non-goal (#442, ADR-0072)
- 2026-11-07: S2 adds *Center on stock* (#495)
- 2026-11-15: S1c, several models per project (#596, ADR-0085)
- 2026-11-16: S13, holding tabs on one-sided jobs (#616, ADR-0086)
- 2026-11-23: S14, drawings from a model's flat faces and outline, answering the open question on the silhouette (#665, ADR-0094)
- 2026-11-27: S2 imports a model at its size, even past the stock; fitting it is the user's choice (#673, ADR-0095)
- 2026-11-27: S1 warns when an STL's size suggests other units than millimetres (#676)
- 2026-11-29: S15, 3D operations limited to selected shapes (#699, ADR-0099)
- 2026-11-30: S10, waterline can finish shallow areas too (#700, ADR-0101)
- 2026-12-19: S10, waterline filling shallow areas laps the model's outline (#712, ADR-0102)
