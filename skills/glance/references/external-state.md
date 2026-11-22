# Modeling external state

Use this reference for operations touching a database, object store, external API, or queue. Inspect actual callees, ordering, error handling, and service guarantees in code and configuration. Distinguish the relevant states, using separate variables where necessary to show what remains after an operation.

## Boundaries and intermediate states

- Identify operations inside the database transaction and network or storage operations outside it. A database rollback may leave external side effects intact.
- Examine the state before an external call, after success, and after a later failure. A timeout or error may leave work completed, unstarted, partially completed, or of unknown outcome. Include possibilities supported by evidence and identify unknowns.
- Trace database reads and writes, commit and rollback results, and what the caller can observe after a timeout or cancellation. A failed commit or rollback response can leave the actual outcome unknown.
- For bulk deletion or multiple updates, check whether some operations can succeed before others fail. Reflect execution order and state-specific error responses in the model.

## Retries and concurrency

- Determine whether the implementation retries or returns the failure to the caller. Model idempotency, duplicate calls, compensation, and recovery through retries only when supported by the implementation or service contract.
- Check whether concurrent requests, asynchronous work, or external changes affect the property. Model relevant intermediate states and interruption points. Document ordering and visibility assumptions. If concurrency is excluded, state the single-execution assumption.
- For APIs and queues, distinguish sending a request, receiving a result, and changing remote state. Verify delay, duplication, ordering, and delivery guarantees in contracts or code. Mark unknown guarantees explicitly.

## Model and report

Describe external state, preconditions and postconditions, state left by errors, and desired properties. Include plausible outcomes conservatively or explain why they are outside the exploration and what remains unknown. Record initial states, finite bounds, atomic operations, observable reads and writes, and assumptions in `model.md`.

For example, registering measurement results might affect both a database record and measurements in external storage. Consider storage succeeding before database registration fails. Check the code and service contracts to establish what rolls back and what remains in storage. Record any uncertainty as an assumption.

For a counterexample, show the model path and assumptions, then check separately whether the code allows it. TLC alone cannot establish an implementation defect or implementation correctness.
