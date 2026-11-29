# US1 — Public Tutor Search Increment
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Recorded 2026-11-29 on `codex/tuition-speckit-rebuild`, baseline `4993cd2` plus uncommitted work. This completes T010/T015, not the full discovery story.

## Implementation

`TutorViews.tsx` restores the prototype `search` composition: title/description/create action, white filter panel, applied chips/clear, result heading/count, sorting and three/two/one-column white cards. Cards use profile UUID links, approved fields, explicit unknown price/reputation labels and shared root typography/tokens. URL criteria, sorting and page survive profile navigation; tab scroll is restored after data and fonts are ready. Guest create action opens the shared sign-in modal over the current page and returns focus on cancel.

The six monthly comparison bands use eight hours/month, clearly distinguished from actual tuition. `routers/tutors.py` applies exact Decimal monthly boundaries divided by eight as PostgREST hourly-price predicates before count/offset/limit. Legacy hourly bounds remain intersected rather than replaced. Numeric predicates exclude null prices. Existing price sorts keep nulls last; supported sorts now use profile UUID as final stable tie. No schema/RPC change was needed.

Frontend query transport allowlists current public search parameters; unknown URL fields are not sent as filters. Invalid enum/page/limit remains a server validation error. Filter/sort changes reset page to one. Source-dependent gender/rating ordering is not enabled with fabricated data.

## Evidence

- Before implementation, new backend tests failed on ignored `budget_tier`, wrong count/intersection and account UUID tie; new browser tests failed on missing prototype sections.
- After implementation, **78 backend tests** and **28 client tests** passed. The new six backend tests exercise all boundary sides, null rates, legacy-range intersections, empty out-of-page results with accurate count, invalid inputs, profile UUID ties and unsupported source-dependent criteria. Provider behavior is controlled; this is not live RLS evidence.
- `test-tuition-search-browser.mjs` passed: panel/card layout, 390/768/1024/1440px with three/two/one columns and no horizontal page overflow, budget/sort interaction, accurate supplied count/page, individual filter removal, page reset, profile UUID link, return filter/page/scroll, late-response cancellation, loading/empty/error/retry and Guest modal focus. HTTP/session data is synthetic.
- Stateful Tuition main-flow fixture passed again after the new Tutor views; no real database writes.
- Production build passed. Actual configured3109->8002 browser smoke passed board/search200, `budget_tier=1m_2m`, checked public projection and Guest protection, with zero mutations. The real dataset was not seeded to exercise every boundary; exact band correctness comes from the controlled contract tests above.

## Capture index

Ignored synthetic artifacts in `frontend/test-results/tuition-tutor-pages/`:

| State | Files |
| --- | --- |
| Search with subject/grade/monthly band/price order | `tutor-search-{390,768,1024,1440}.png` |
| Feedback | `search-loading.png`, `search-empty.png`, `search-error.png`, `search-guest-protection.png` |

The four-width captures use 1000px viewport height and full-page screenshots. The desktop search and profile/mobile images were visually inspected; no pixel-equivalence or complete 200% text/keyboard audit is asserted. Reproduce with the separate fixture build from [main-flow.md](main-flow.md), then set `TUITION_SNAPSHOT_DIR=./test-results/tuition-tutor-pages` and run `node scripts/test-tuition-search-browser.mjs`.

T009/T013/T014 have partial implementation evidence only. T011/T012 and approved gender/reputation source acceptance remain open; see [source proposal](../contracts/public-discovery-source.md). Rating-default discovery and verified reviews remain required and incomplete. No shared migration, live write, account creation, commit/push/merge or team approval occurred.
