---
"@furrow/cam-core": patch
---

Move the geometry kernel to Clipper2 3.0.0 (`clipper2-ts`). Contours can start at a different point or run in a different order, and relief roughing rings follow the model's nearly flat concave corners more closely, so exported programs change slightly. Peel clearing still never cuts wider than the step-over, through a neck too.
