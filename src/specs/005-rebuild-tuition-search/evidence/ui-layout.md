# Tuition Board, Details, Queue and History Layout
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Recorded 2026-11-29 on `codex/tuition-speckit-rebuild`, baseline `4993cd2` plus uncommitted work. This increment implements T042/T049 and refines the history composition from T056. It does not complete all 66 tasks or authenticated live acceptance.

## Composition and behavior

The approved `prototype_tuition_request_search.html` anchors `board`, `queue` and `applications`, together with `shared-ui-ux-guidelines.md`, guide the composition. `RequestViews.tsx` and `tuition.css` reuse the existing root Header/container, Bridge Sans, colors, panels and control tokens.

- Board/own-request cards have white surfaces, accent top borders, regular-schedule chips, explicitly labeled four-week tuition basis and optional public context. Filters have their own white panel, removable chips and clear control. Counts describe the current page rather than inventing a global total.
- Details separate public learning information from the action sidebar on desktop; they stack below 1024px. Only owner details render the private-address box. Official schedules remain distinct from privately coordinated trial dates.
- Queue rows group avatar/name, authoritative status, public qualifications, rate/proposal, note and selection action. Unavailable metadata is labeled rather than fabricated. Whole-request context still prevents selecting another candidate when the active candidate is on another page.
- History cards group class title/status and eligible controls. Reporting/payment remain disabled with a visible explanation while their owning routes are unavailable.
- Board and owner-list links preserve local filter/page queries and tab scroll position. Return destinations are restricted to the matching local list. Candidate-profile return preserves queue page/query and account-scoped scroll.

## Observed checks

| Check | Result and boundary |
| --- | --- |
| Client units | 27 passed, including safe local list return and existing schedule/privacy/outcome checks. |
| Stateful browser fixture | Publication, application, selection/reserve, history/reload and pending withdrawal passed. Fake SDK sessions and intercepted HTTP; no live database writes. |
| Unknown-response fixture | Publication/selection/withdrawal reconciliation passed after simulated recorded writes with lost responses; no duplicate mutations. |
| Return navigation | Board subject/grade/page and scroll restored after detail; queue page 2 and scroll restored after candidate profile. |
| Responsive layout | Board, detail, owner queue and selected history each passed at 390/768/1024/1440px: no document horizontal overflow and white content panels. Detail sidebar position is asserted at all four widths. |
| Visual inspection | Desktop board/detail and mobile queue captures inspected; Vietnamese text, schedule chips, fallback avatar and stacked controls are readable. This is composition verification, not a pixel-equivalence claim. |
| Production build | `npm run build` passed compilation, type/lint checks and static generation for the actual configured preview. |
| Real public browser smoke | `node scripts/test-tuition-live-public.mjs` passed actual3109->8002 board200, absence of the checked private fields and Guest protection at `/requests/new`; zero API mutations. This does not prove authenticated writes or complete RLS coverage. |

## Capture index

All captures are synthetic fixtures under ignored `frontend/test-results/tuition-layout/`; they contain no real user identities or addresses. Each viewport uses a 1000px-high browser window and full-page capture. The long public learning-goal text exercises wrapping.

| View / route and state | Files |
| --- | --- |
| Board `/classes?subject=English&grade=grade_6&page=1` | `class-board-{390,768,1024,1440}.png` |
| Public detail `/classes/[request-id]?return=...` | `class-detail-{390,768,1024,1440}.png` |
| Owner detail and queue `/requests/[request-id]`, selected plus reserve | `owner-queue-{390,768,1024,1440}.png` |
| Own history `/applications`, selected but not assigned | `selected-history-{390,768,1024,1440}.png` |
| End-of-flow states | `owner-selected.png`, `selected-history.png`, `withdrawn-history.png` |

19 images were generated. The separate response-loss run stores its final three states in `frontend/test-results/tuition-layout-recovery/`. Reproduce with the isolated fixture build described in [main-flow.md](main-flow.md), setting `TUITION_SNAPSHOT_DIR=./test-results/tuition-layout` for the normal run. Live public read results are recorded separately in the acceptance index.

T060 remains open: full state coverage, paired prototype captures, 200% text enlargement, font/focus/keyboard audit and search/profile restoration are still pending. Persistent server drafts and external integration/source gates also remain open. The group has not agreed the live test actor setup or account count; fixture actors are examples, not that decision. No account creation, migration, live write, commit, push or merge is performed by this increment.
