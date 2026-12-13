---
"@furrow/post": patch
---

Long notes in a G-code file's header, such as a two-sided project's instructions for turning the stock over, are now split over several comment lines of at most 72 characters, so GRBL and FluidNC no longer stop on a line that is too long.
