# AI CV: Three-Template Integration

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

The CV page loads Tutor profile data automatically. Gemini selects source excerpts; the frontend controls visual presentation. No separate model training or fine-tuning is performed.

The quota RPC randomly selects one of `charcoal-sidebar`, `blue-columns`, or `burgundy-header` before generation, without reusing layouts from an account's successful CV generations. Failed generations do not consume a layout. Reloading the page does not reset successful-generation history. The selected template changes presentation only; it does not invent or change Tutor facts. All templates support PNG download, omit desired hourly tuition and expand vertically for long content.

The three visual directions follow the approved CV layout preview styles (`charcoal-sidebar`, `blue-columns`, and `burgundy-header`), rendered deterministically with fixed HTML/canvas styling.

Implementation: `src/frontend/src/lib/ai/tutorCvLayouts.ts`, called by `src/frontend/src/app/tutor/ai-cv/page.tsx`.

Validation: TypeScript passes; quota and template selection are covered by the isolated SQL test below. Chromium checks rendered three distinct PNGs, tested 100 non-repeating consecutive selections and verified long content remains visible. These renderer checks use test data and do not prove a live Gemini request succeeded.

## Three-successful-generation quota

The authoritative policy is three successful CV generations per verified Tutor account. `reserve_tutor_cv_generation` atomically reserves a pending slot before Gemini is called and selects a layout not used by a successful generation. A failed or timed-out generation does not consume a successful-generation slot. A concurrent pending request is blocked until it finishes or expires after 150 seconds. A fourth successful generation is denied without reaching Gemini. Refreshing the page or parallel requests cannot reset the limit. Missing quota RPC/configuration fails closed without calling Gemini. Existing audit records without this policy marker do not count.

`GET /api/ai/tutor-cv/quota` returns the remaining count and all successful CV generations for browsing and download after reload, without another provider call. Apply migration `20261204120000_count_only_succeeded_cv_generations.sql` before deploying the corresponding backend. Test with `src/supabase/tests/cv_generation_quota.test.mjs` in PGlite and `src/backend/tests/test_tutor_cv.py` using mocked HTTP.
