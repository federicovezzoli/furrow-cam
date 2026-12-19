---
"@furrow/post": patch
"@furrow/workspace": patch
---

The simulator and the export check now read a homing command followed straight away by a comment, such as `$HZ(home)` or `$HZ;home`, as homing only the axes it names, instead of losing the tool's whole position.
