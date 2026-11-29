# UI and Integration Contract
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-28. Design derives from the [feature spec](../spec.md), [prototype](../../../../docs/analysis-and-design/prototype_tuition_request_search.html) and [shared guidelines](../../../../docs/analysis-and-design/shared-ui-ux-guidelines.md).

## Route and composition map

| Route | Required inner composition / prototype anchor |
| --- | --- |
| `/tutors` | `search`: title/description/create action, white filter panel, applied chips/clear, result count/sort, three-column cards at1440, pagination. |
| `/tutors/[id]` | `profile`: profile UUID; intro/verified identity, subjects/qualifications/bio/reviews, separate price/info/action sidebar. |
| `/requests` | `requests`: own-request summary/status cards, create/resume draft entries, detail/queue/closure actions. |
| `/requests/new` | `requestForm`: max720px; visible three-step progress; step1 learning details/location/publicness; step2 official fixed/flexible schedule and price basis; step3 full review and single publish action. Existing `/requests/create` alias must resolve consistently without duplicating forms. |
| `/requests/[id]` | Own request details and candidate queue (`queue` rows); preserve existing single route ownership, no invented queue URL. |
| `/classes` | `board`: filters/chips/count, full public class cards, consistent price/status/availability summaries. |
| `/classes/[id]` | Public detail panels and application side panel/confirmation, guest protection; no owner controls. |
| `/applications` | `applications`: Tutor history cards with class name/level/status and allowed actions. |
| `/applications/[id]` | Retained public class context for this applicant, truthful outcome and eligible handoff entries. |

Root layout owns Header/main/footer, font and 1200px outer gutters; feature views do not copy the shell. Consume existing Bridge Sans400/700 and root tokens (paper/surface/accent/ink/muted/line, radii10/16/24/pill). Feature classes only define composition. Desktop detail columns stack on mobile, cards3->2->1 where space permits. Verify390/768/1024/1440 and200% text, 44px targets and >=14px status text. Shared navigation configuration owns labels/active matching; queue/detail inherit the correct area, unrelated links remain unselected.

## Interaction and feedback

- URL stores public filter/sort/page values; account-scoped in-memory history restores scroll when returning. No private draft/address in URL. Reset page when criteria change and cancel/ignore superseded requests.
- Guest protected action invokes shared SignInRequired over the existing page, safe local next route, focus restoration on cancel. Authentication returns to review, never silently applies/publishes. Wrong mode and unverified states have specific actions.
- Step back/forward preserves controlled fields, empty numbers and selected schedule mode. Blur validation plus accessible linked error summary on blocked progression; focus first relevant error. Partial saved progress is labeled incomplete. Review distinguishes public text from private full address. Online removes physical locations.
- Draft feedback separates unsaved, saving, saved, failed, stale conflict and uncertain result. Unsaved exits/discard require an appropriate confirmation. Unknown publication keeps the immutable reference and the attempted saved snapshot; reconciliation never reports newer edited fields published.
- All lists/details have loading, empty, unavailable and safe retry states. Writes have explicit confirmation, busy protection, definitive failure, uncertain result and recorded success. Success uses live-region status; destructive failures use alert; color is supplementary. Full-viewport dialogs trap focus, Escape/cancel returns focus, background cannot be operated.
- No trial-availability field, slot-booking button or trial-date confirmation. Labels say official desired learning schedule. Legacy trial state may be displayed read-only when backed by authoritative external evidence.

## Owner boundaries and delivery gates

| Dependency / owner | Proposed contract and completion gate |
| --- | --- |
| Tutor profile / Nhân | Review approved public gender field/projection and profile UUID semantics. No private application read to fill discovery. |
| Reviews / UC-23 owner | Supply verified public aggregates and paged reviews keyed by profile UUID; review eligibility/moderation stays external. FR-009/012 incomplete until real source integrated. |
| Schema / shared X1-X2 owners | Review additive private draft/CAS/publication wrapper and public read projections; preserve existing caller JWT/RLS and lifecycle invariants. |
| Schedule reporting / UC-17 owner | Supply actual authorized destination and accepted class/application ID semantics. Show selected-only entry beside View Class; disabled explanation until available. No local guessed URL. |
| Payment/insurance owner | Supply actual authorized destination, current applicable policy/amount/deadline and contact-release decisions. Tuition forwards references, not authority. Selecting a Tutor never marks paid or releases contacts. |
| Notifications / X5 owner | Consume committed event once per logical event+recipient; provide retry/delivery evidence without logging PII. Selection targets selected Tutor; closure and official assignment notify affected candidates according to authoritative outcome. Remaining candidates stay pending during trial. |

Existing selection event `tuition_amount` is the original `budget` unit price, not monthly tuition; its `payment_open_by` value is not authority for current policy. The consumer must obtain labeled original unit and computed monthly basis and resolve plan/fee/deadline through the financial owner before composing payment communications. Review additive event versioning with owners rather than silently redefining old payload semantics. Outbox insertion, provider acceptance and delivered mail are separate evidence stages; application/request success must not be undone or falsely retried because email delivery failed.

External route/provider absence is shown honestly, with no fake fixture success. Disabled handoff is a supported unavailable state, not evidence of a completed end-to-end workflow. No contract in this plan authorizes sending messages or changing live team systems during planning.

## Screenshot evidence matrix

Capture prototype and rebuilt views at1440 with matched fixtures for layout comparison; label fixture evidence. Repeat key search/detail/form/queue/application screens at390/768/1024 and200% text. Record actual font loading/Vietnamese glyphs and keyboard focus. Capture each form step including fixed/flexible single-day schedules; public/private review; queue selected candidate on another page; ordinary closed versus assigned elsewhere; guest/wrong-mode/unverified; loading/empty/error/validation; saved/conflict/uncertain/reconciled success. Real authenticated captures use isolated test records with redacted private values. Store screenshots with route, viewport, state, source commit and fixture/live marker; do not mark a fixture write as persisted.
