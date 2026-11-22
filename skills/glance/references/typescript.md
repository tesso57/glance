# Modeling TypeScript

Read the relevant TypeScript or JavaScript code. Identify function or API entry points, callers, and state reads and writes. Cite files and lines and distinguish observations, abstractions, assumptions, and unknowns.

## Types and runtime boundaries

- Use unions, enums, and annotations to identify candidate values. Check runtime validation and callers for external requests, JSON, databases, JavaScript, `any`, and type assertions.
- Check reachability, branches, and exceptions for `undefined`, `null`, missing properties, and values outside the declared type. If the model assumes well-typed input, document that assumption and any boundary validation.
- Group out-of-type values under `other` only after verifying equivalent behavior for the operation. Retain differences or uncertainty otherwise.

## Results and intermediate changes

- Trace normal returns, `throw`, Promise resolution or rejection, and changes made before each. Follow `try`, `catch`, `finally`, and callers that translate or recover from failures. Changes may survive exceptions.
- For `task.status = "done"; await save(task)`, inspect both memory and persistence when `save` rejects. Check whether storage changed or rolled back.
- Explain why intermediate states and failures can be omitted when collapsing a call into one transition. Model a read through its relationship between state and output.

## Asynchronous work and shared state

- Inspect `await`, Promise chains, timers, events, and concurrent requests. If other work can observe or modify state while waiting, model the transitions on either side of that wait. Establish whether a race is reachable.
- When one member of `Promise.all` rejects, other work can continue. Verify completion, failure, cancellation, and side effects of each operation in the code or dependency.
- Distinguish shared references, assignment, mutation, and shallow and deep copies. Record unresolved aliases. State assumptions about relevant runtime behavior such as getters or proxies.

## Callees and external state

- Trace implementations, registered handlers, and reads and writes to databases, storage, or external APIs. Distinguish reported success or failure from actual side effects. Mark unresolved dynamic dispatch or dependencies as unknown.
- For databases, caches, files, and APIs, identify state, update order, and evidence for atomicity. External effects may survive a database rollback.

## Verification scope

Describe possible starting states, success and failure states, returns, exceptions, and desired properties. Document input bounds, async work, external dependencies, and exception handling included. TLC checks the configured model. Type safety and implementation correspondence need separate evidence.
