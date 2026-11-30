---
"@furrow/post": patch
"@furrow/workspace": patch
---

The simulator no longer warns that the tool's position is unknown when a block homes Z (`$H` or `$HZ`) and then makes only X and Y rapids, such as to a probing location at a tool change. This assumes that Z homes upwards, clear of the stock.
