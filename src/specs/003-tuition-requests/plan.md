# PR27 Implementation Plan — PA4

Author: Ức Nguyễn Anh Võ. Updated 28/11/2026.

See [screen/API contract](spec.md) for endpoints, retry rules and integration boundaries.

1. Reuse main Header/Auth/Dialog; route four owned areas to real pages.
2. Keep backend and frontend together in PR27, including the backend history through PR32 `1a6f97c`; read the public Tutor view through the bundled API.
3. Map fixed/flexible payloads and private/public location to the atomic publication API.
4. Retain a stable publication key and block resending unknown outcomes until lookup.
5. Add role-gated owner requests/queue, Tutor history and selection/withdrawal confirmations.
6. Verify schema helpers/API transport, production build and fixture browser smoke checks.
7. After deploying the combined PR27 with X1, verify actual persistence, concurrent decisions and payment/schedule handoffs with the owning modules. Do not claim those integration checks from browser fixtures.
