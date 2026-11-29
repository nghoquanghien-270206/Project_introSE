# Prototype Composition and Capture Map
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Source: docs/analysis-and-design/prototype_tuition_request_search.html and shared-ui-ux-guidelines.md. Updated2026-11-29. Common shell/Bridge Sans/tokens belong to root layout; current feature CSS consumes existing tokens and never defines another main/Header/footer.

Board/detail/queue/history: [ui-layout.md](ui-layout.md) indexes19 fixture captures. Latest search/profile restoration adds16 captures in [us1.md](us1.md)/[us2.md](us2.md), all four viewport checks, return context and Guest protection. The verified-review source/list and full T060 audit remain pending.

Second increment: the form now has three visible stages with detail/review panels, stage indication, official ScheduleEditor and back/exit controls. Current captures are under `frontend/test-results/tuition-three-step/` and indexed in us3.md. Earlier combined-form captures below remain historical first-increment evidence; they are not the current three-step layout. Durable save/conflict/unknown-save layouts still require API integration. No200% zoom completion is claimed.

| Prototype anchor | Route / source | Target / current first increment |
| --- | --- | --- |
| search | /tutors, TutorViews.tsx | White filter panel/chips/count/sort/3-2-1 cards/paging, server monthly bands and return scroll implemented; rating/gender source incomplete |
| profile | /tutors/[id], TutorViews.tsx | Identity/price intro, public qualifications/methods, responsive sidebar and protected CTA implemented; reviews show honest unavailable state pending source |
| requestForm | /requests/new, TuitionRequestForm.tsx | Details -> schedule -> review/publication implemented; see us3.md for fixtures and durable-draft limitations |
| scheduleMarkup | ScheduleEditor.tsx | Implemented official fixed/flexible panel,1-day guidance, controlled ranges/frequency/duration/errors,4-week estimate and basis; trial coordination is informational only |
| requests/board/detail | /requests, /classes, RequestViews.tsx | White filter/card composition, schedule/tuition summaries, public/private detail panels and responsive action sidebar; list return filters/page/scroll checked |
| queue | /requests/[id], RequestViews.tsx | Responsive candidate rows, whole-request selection context and account-scoped return page/scroll implemented and fixture checked |
| applications | /applications and retained detail, RequestViews.tsx | White status/action cards, withdrawal/reconciliation and truthful disabled external entries; responsive fixture checks passed |

Fixture captures under `frontend/test-results/tuition-fixtures/`: board-mobile.png, form-review-mobile.png, official-schedule-fixed-390.png, official-schedule-fixed-768.png, official-schedule-fixed-1024.png, official-schedule-fixed-1440.png, official-schedule-flexible-incomplete.png. Produced by existing browser script with simulated Learner/HTTP responses and no relational writes. Fixed-schedule captures include the surrounding still-combined form.390px image manually inspected: panel readable, fields/actions inside viewport, official schedule/tuition clearly labeled. Other listed widths passed overflow assertions.

T059/T060 layout, 200%-text & keyboard audit (`frontend/scripts/test-tuition-layout-browser.mjs`, fixture build 2026-11-29): passed across Guest (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`), Learner (`/requests`, `/requests/[id]`, `/requests/new`), and Tutor (`/applications`, `/applications/[id]`) at 390/768/1024/1440px plus 200% root text enlargement with zero page-wide overflow, `Bridge Sans` font verified loaded, all visible interactive controls `>= 44px`, status/step text `>= 14px`, nested-route `aria-current="page"` matching verified, and `SignInRequired` Escape focus restoration verified (capture in ignored `frontend/test-results/layout-audit/guest-class-detail-focus.png`). Real-environment live visual/review screenshots remain separate until M2/M3 completion.
