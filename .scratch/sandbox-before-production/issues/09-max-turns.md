# `max_turns`

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open
Blocked by: 08

## Question

Are the `max_turns` tuned on 2026-12-10 (Code 300, Architecture 150, from `num_turns` read as
turns) kept, put back to 200 and 100, or set from the model requests
[Recount the slice's model requests](08-recount-the-slices-model-requests.md) measured, with a
margin? The limit should stop a runaway execution and stay a signal; a limit that never fires
is neither.
