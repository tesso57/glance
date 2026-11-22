# Modeling states and properties in Go

Use this reference when reading Go. Trace the target function, callees, types, and actual reads and writes. Cite files and lines for observations. Apply the considerations below where relevant, and identify unresolved calls and behavior omitted from the model.

## Values and updates

- Inspect state types, constants, zero values, and argument validation. Constants of a defined type with underlying type `string` need not cover all possible values. Cite validation or state an assumption before excluding other values.
- For updates through pointers, slices, maps, or interfaces, check which changes callers and other references can see. Distinguish copies from shared values and record unresolved aliases.
- A nil pointer, map, slice, channel, or interface behaves differently depending on the operation. Distinguish a nil interface from a non-nil interface containing a nil pointer when relevant. Check reachability and behavior for each case.
- Trace interface calls through implementations, dependency injection, and callers. Mark effects unknown when the dynamic implementation or dependency cannot be identified.

## Returns, errors, and termination

- For each return, pair its value or error with state already changed. Examine errors that are wrapped, translated, or ignored. Returning an error can leave changes in place.
- Inspect reachable `panic` paths, nil dereferences, and `recover`. Track panic separately from returned errors and verify where recovery occurs before claiming an ordinary error response.
- Trace `defer` on return and panic unwinding. Check registration order, argument evaluation, cleanup, and mutations of return values or shared state before modeling termination.
- Distinguish normal return from deadlock. Follow the common TLC guidance for terminal states and keep actual waiting defects visible.

## Concurrency and cancellation

- Check relevant goroutines, channels, mutexes, atomics, `select`, and `context.Context` cancellation and deadlines. Cite which code reads or writes shared state and which synchronization establishes ordering.
- A goroutine may continue external work after its caller returns. Distinguish start, completion, and failure, and state how much waiting and interruption the model covers.
- Include channel send, receive, close, buffering, and competing `select` cases as relevant. Mark unanalyzed concurrency and avoid assuming a particular order or fairness without evidence.
- Define the unit of one TLA+ transition. Grouping multiple Go operations or I/O can hide intermediate failures and interruptions. Explain the basis for atomicity and document omitted details.

## Database and external side effects

- Identify the database operations covered by a transaction and examine commit, rollback, and their errors. Check network and storage operations separately.
- Track what can remain after external side effects, database failures, cancellation, or retries. Use the implementation or library contract to resolve uncertain commit or rollback outcomes. See the external-state reference for details.

## Example

If `Complete(t *Task)` sets `Done` and returns `true` only for `t.Status == InProgress`, check whether a single non-nil call leaves the task done on success and otherwise returns false without changing state. Use callers and scope to decide whether to include nil, other status values, or concurrent changes. Mark unknowns and distinguish observed behavior from design proposals.

References include the [Go specification](https://go.dev/ref/spec), [Go FAQ on nil interfaces](https://go.dev/doc/faq#nil_error), and [Go database transaction guide](https://go.dev/doc/database/execute-transactions).
