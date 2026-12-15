# Chat changes from PA4 to PA5

> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

The comparison starts with the [submitted PA4 package](../Submission/PA4-Group10_WINRAR/README.md), not an intermediate PA5 version. The file list covers this chat update. The milestone comparison below also identifies earlier PA5 work so it is not attributed to the latest change.

## Files changed in this chat update

The inventory covers authored documentation, including change logs, test criteria and operational guidance. Spec Kit-generated files and architecture documents are excluded from this inventory only.

| File | What changed |
| --- | --- |
| [docs/changes-chat-pa5.md](changes-chat-pa5.md) | Index the changed documentation and separate the PA4 baseline from subsequent chat work. |
| [docs/requirements/vision_document.md](requirements/vision_document.md) | Describe personal inbox controls and distinguish them from class cancellation. |
| [docs/requirements/changes-vision-document-pa5.md](requirements/changes-vision-document-pa5.md) | Compare the messaging scope with the PA4 delivery boundary. |
| [docs/analysis-and-design/use_case_model.md](analysis-and-design/use_case_model.md) | Separate class participants’ permissions from the AI assistant. |
| [docs/analysis-and-design/changes-use-case-model-pa5.md](analysis-and-design/changes-use-case-model-pa5.md) | Record the UC-20 and UC-24 behavior changes. |
| [docs/analysis-and-design/direct_messaging_specifications.md](analysis-and-design/direct_messaging_specifications.md) | Specify reading, organization, personal deletion, identity access and the API. |
| [docs/analysis-and-design/changes-direct-messaging-specifications-pa5.md](analysis-and-design/changes-direct-messaging-specifications-pa5.md) | Correct the PA4 entry points and compare individual inbox actions. |
| [docs/analysis-and-design/ai_tutor_search_specifications.md](analysis-and-design/ai_tutor_search_specifications.md) | Define transcript formatting while retaining input privacy checks. |
| [docs/analysis-and-design/changes-ai-search-spec-prototype-pa5.md](analysis-and-design/changes-ai-search-spec-prototype-pa5.md) | Distinguish existing AI keyboard behavior from new Markdown rendering. |
| [docs/analysis-and-design/shared-ui-ux-guidelines.md](analysis-and-design/shared-ui-ux-guidelines.md) | Align composer, badge, menu and transcript behavior. |
| [docs/analysis-and-design/change-shared-ui-ux-pa5.md](analysis-and-design/change-shared-ui-ux-pa5.md) | Compare the separate PA4 surfaces with the shared interaction rules. |
| [docs/test/pa5-ui-execution.md](test/pa5-ui-execution.md#chat-acceptance-checks) | Add two-participant acceptance checks, separate from previous test results. |
| [docs/test/changes-ui-execution-pa5.md](test/changes-ui-execution-pa5.md) | Record the additional chat checks and their purpose. |
| [src/supabase/migrations/README.md](../src/supabase/migrations/README.md) | Place the inbox migration after public-class pagination and explain rollout behavior. |

## Chat layout follow-up

The [submitted PA4 class prototype](../Submission/PA4-Group10_WINRAR/use_cases/prototype-direct-messaging.html) showed a class list with a preview and status. It had no personal pin or mute controls. The [updated prototype](analysis-and-design/prototype-direct-messaging.html) demonstrates both indicators and the in-row menu. The application also saves each choice for the current participant.

Earlier in PA5, a participant had to wait for the server to close the menu and show a change. Both inbox views now update immediately. A failed save restores the confirmed setting and reports the error. Newer messages and unread counts survive either outcome. The initiating view uses the returned preference directly, and the service reads independent inbox data in parallel.

The inbox now starts with the list and a wider empty pane on desktop, or the list alone on mobile. The ellipsis is a compact anchored popover. The active header only shows the participant name; its dropdown provides a mute switch and **Xem hồ sơ**, which opens a separate authorized view. AI and class chat use the same composer component.

| Authored document | Follow-up |
| --- | --- |
| [UC-20 specification](analysis-and-design/direct_messaging_specifications.md) and [Changes](analysis-and-design/changes-direct-messaging-specifications-pa5.md) | Specify the new interaction and authorized profile destinations. |
| [Shared UI guidelines](analysis-and-design/shared-ui-ux-guidelines.md) and [Changes](analysis-and-design/change-shared-ui-ux-pa5.md) | Specify layout, compact dismissible menus, single-name header and shared composer. |
| [PA5 UI checks](test/pa5-ui-execution.md#chat-acceptance-checks) and [Changes](test/changes-ui-execution-pa5.md) | Verify stable layout, viewport bounds, focus, mute state and profile protection. |
| [Chat changes index](changes-chat-pa5.md) | Record the follow-up separately from the earlier PA5 inbox changes. |

## What changed since the PA4 submission

### Messaging and AI

[PA4 Vision §5.1.6](../Submission/PA4-Group10_WINRAR/vision_document/vision_document.md) deferred the live messaging pages, APIs and tables. The [UC-20 specification](../Submission/PA4-Group10_WINRAR/use_cases/direct_messaging_specifications.md) and [class prototype](../Submission/PA4-Group10_WINRAR/use_cases/prototype-direct-messaging.html) described the intended lifecycle. The [AI assistant](../Submission/PA4-Group10_WINRAR/use_cases/ai_tutor_search_specifications.md) already supported keyboard submission.

| Area | PA4 submission | Earlier PA5 work | Current chat update |
| --- | --- | --- | --- |
| Sending | Class prototype used a submit button. AI used Enter and Shift+Enter. | Class chat became available in a floating panel and on `/messages`. Enter added a line in both class composers. | Enter sends once, Shift+Enter adds a line and input-method composition does not send. |
| Unread messages | The prototype showed the number of classes. | The launcher counted active classes, even after reading. | Display unread incoming messages per class and in total. Hide zero counts. Existing messages start read at rollout. |
| Inbox controls | Only class cancellation removed the shared history. | Assignment, cancellation, dispute locks and live updates became application behavior. | Each participant can mark unread, pin, mute and hide a conversation. A sender can hide one sent message for themselves. Neither action erases the recipient’s copy. |
| Identity | The prototype displayed the other participant’s name and role. | The class header did not open a profile. | Open limited identity details and offer a public tutor link only when eligible. |
| Formatting | Both prototypes used plain text. | The shared launcher kept the two transcripts separate, still as plain text. | Render safe Markdown on both sides of both chat types, preserving line breaks without embedding images or executing HTML. |

Assignment still requires verified fee settlement. Administrators cannot inspect the private conversation. The assistant receives no class messages. Muting controls new Bell alerts, not unread counts.

### Other PA5 milestones already documented

These changes provide context, not additional implementation in this chat update.

- [Discovery and class requests](analysis-and-design/changes-tuition-request-search-specifications-pa5.md): tutor codes, portrait cards and preferred-tutor nominations extend the PA4 search and request flow. [List checks](test/changes-ui-execution-pa5.md) cover database pagination and returning to filtered results.
- [Notifications and navigation](analysis-and-design/change-shared-ui-ux-pa5.md): signed-in users gained an in-app Bell and role-specific navigation. The chat badge remains independent of the Bell.
- [Verified reviews](analysis-and-design/changes-rating-and-review-specifications-pa5.md): the proposed PA4 workflow gained review submission, masked public reviews and rating summaries on tutor profiles.
- [Settlement and refunds](changes_insurance_pa5.md): PA5 clarified payment exceptions, payout verification and the information available during refund review.
