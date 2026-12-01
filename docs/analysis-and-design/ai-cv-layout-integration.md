# AI CV: Three-Template Integration

The CV page loads Tutor profile data automatically. Gemini selects source excerpts; the frontend controls visual presentation. No separate model training or fine-tuning is performed.

The quota RPC randomly selects one of `charcoal-sidebar`, `blue-columns`, or `burgundy-header` before generation, without reusing an account’s previously reserved layouts. Reloading the page does not reset this history. The selected template changes presentation only; it does not invent or change Tutor facts. All templates support PNG download, omit desired hourly tuition and expand vertically for long content.

The three visual directions come from the earlier repository layout previews. Exact fidelity to the user's original three attachments has not been verified because those originals are not available in the current session.

Implementation: `src/frontend/src/lib/ai/tutorCvLayouts.ts`, called by `src/frontend/src/app/tutor/ai-cv/page.tsx`.

Validation: TypeScript passes; quota and template selection are covered by the isolated SQL test below. Chromium checks rendered three distinct PNGs, tested 100 non-repeating consecutive selections and verified long content remains visible. These renderer checks use test data and do not prove a live Gemini request succeeded.

## Three-attempt quota

The authoritative policy is three provider attempts per Tutor account, including the first generation. `reserve_tutor_cv_generation` atomically reserves a slot before Gemini is called, selecting an unused layout. The fourth call is denied without reaching Gemini. Refreshing the page or parallel requests cannot reset the limit. An attempted request that times out still consumes a slot because the provider may have processed it. Missing quota RPC/configuration fails closed without calling Gemini. Existing audit records without this policy marker do not count.

`GET /api/ai/tutor-cv/quota` returns the remaining count and the latest successful CV for download after reload, without another provider call. Apply the prepared SQL migration before restarting the backend; it has not been applied to the shared database. Test with `src/supabase/tests/cv_generation_quota.test.mjs` in PGlite and `src/backend/tests/test_tutor_cv.py` using mocked HTTP.
