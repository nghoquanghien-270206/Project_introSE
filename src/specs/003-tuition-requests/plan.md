# PR27 Implementation Plan — PA4

Author: Ức Nguyễn Anh Võ. Updated 27/11/2026.

See [screen/API contract](spec.md) for endpoints, retry rules and integration boundaries.

1. Reuse main Header/Auth/Dialog; route four owned areas to real pages.
2. Remove legacy trial-booking and simulated success components; read public Tutor view through PR32.
3. Map fixed/flexible payloads and private/public location to the atomic publication API.
4. Retain a stable publication key and block resending unknown outcomes until lookup.
5. Add role-gated owner requests/queue, Tutor history and selection/withdrawal confirmations.
6. Verify schema helpers/API transport, production build and fixture browser smoke checks.
7. After X1 and PR32 merge, verify actual persistence, concurrent decisions and payment/schedule handoffs with the owning modules. Do not claim those integration checks from browser fixtures.
