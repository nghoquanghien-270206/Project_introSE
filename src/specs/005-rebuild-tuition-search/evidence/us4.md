# US4 First-Increment Evidence
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Date2026-11-28. Four backend schedule tests pass: one weekday/two nonoverlapping lessons; fractional flexible values and duration>1440 rejected; trial fields and empty schedule rejected; touching ranges allowed, overlaps/overnight rejected. Existing backend tests additionally cover precision, flexible capacity and Decimal estimates. No backend schema change was needed for these confirmed rules.

Four new client tests pass after fixing two failures: integer1-7 flexible frequency/integer1-1440 duration; fixed per-session estimate derives from actual ranges despite stale frequency; one-day success/empty schedule failure; unequal fixed hourly estimate versus flexible intended lessons. Existing20 client tests also pass. Existing browser fixture suite now verifies the official schedule panel and captures four widths plus incomplete flexible input; all11 checks pass. Build/type/static generation passes.

The new ScheduleEditor is used by the existing request form. It preserves controlled empty inputs, labels fixed/flexible regular learning and shows an unavailable estimate while schedule information is incomplete. It creates no trial/calendar/contact/payment state. Validation failure text remains next to relevant fields. Styling consumes existing global tokens.

No live database schedule insertion, cross-browser draft recovery or200% text audit occurred. T028 and the overall US4 live acceptance remain unchecked. This is unit/fixture evidence, not a completed integrated user story.
