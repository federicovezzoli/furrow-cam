---
"@furrow/cam-core": patch
"@furrow/workspace": patch
---

Waterline finishing with *Finish shallow areas* on and the model boundary now ends with a lap round the model's outline, as it already did round shapes. A steep face running down to the outline no longer keeps a ridge where the last contour stopped short of the edge: on a 45° ramp with a 3 mm ball and a 30% step-over, up to 0.57 mm is left at the low edge instead of 0.99 mm, less than parallel passes leave. Waterline with filling off, within shapes, a margin or the whole stock, and parallel and spiral finishing are unchanged (ADR-0102).
