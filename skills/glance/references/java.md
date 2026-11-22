# Modeling states and properties in Java

Trace entry methods, callees, types, and state reads and writes. Cite files and lines. Apply these considerations where relevant, and identify behavior you could not analyze and behavior outside the model.

## Values, references, and dispatch

- Inspect state enums, fields, constants, and input validation. Trace callers to see whether `null` can arrive, where it is checked, and what dereferencing it does. Distinguish primitives, references, `Optional`, and converted external input. Check runtime validity independently of types and annotations.
- For shared mutable objects or collections, distinguish assignment from mutation and shallow from deep copies. Check which references can observe each change, including changes visible mid-operation.
- Follow calls through interfaces, inheritance, dependency injection, and proxies into implementations or configuration. Mark unresolved side effects and failures explicitly.

## Returns, exceptions, and cleanup

- Map each return, checked exception, and unchecked exception to prior state changes and the result received by the caller. Changes may survive an exception.
- Check recovery or translation in `catch` and state mutations in `finally` on return or throw. A return or exception in `finally` can replace the original outcome.
- When `try-with-resources` cleanup has relevant side effects, check close order and failures, including primary and suppressed exceptions. Record any omissions.
- Distinguish normal completion from deadlock. Apply the common TLC guidance for terminal states.

## Concurrency and external state

- Check relevant `synchronized` blocks, `volatile` fields, locks, atomics, executors, futures, and interrupts. Use code and library contracts to establish shared reads and writes, ordering, waiting, failure, and cancellation. Document assumptions about scheduling or fairness.
- Define the operation represented by a TLA+ transition. Combining updates or I/O can hide failures and states visible to another thread. Record omitted details.
- Check the actual scope, commit, rollback, and exception behavior of database and declarative framework transactions. Check network and storage effects separately. Record unknown proxy or applicability conditions. See [Modeling external state](external-state.md).

## Model and verification scope

Describe states before the operation, states after success or failure, return values and exceptions, and desired properties. Identify included, assumed, and omitted inputs, callees, concurrency, external dependencies, atomicity, and abnormal exits. TLC checks the configured finite model. Agreement with the Java implementation requires separate evidence.
