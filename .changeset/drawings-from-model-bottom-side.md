---
"@furrow/cam-core": minor
"@furrow/workspace": minor
"@furrow/mcp": minor
"@furrow/ui": patch
---

Drawings from model now draws the bottom side in two-sided projects: with the bottom side in view, the faces looking down become levels measured from the bottom face, ready for bottom-side pockets, profiles and drilling. The MCP tool `drawings_from_model` takes an optional `side`.
