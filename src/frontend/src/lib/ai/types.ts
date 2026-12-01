export type AssistantGradeLevel =
  | "grade_1"
  | "grade_2"
  | "grade_3"
  | "grade_4"
  | "grade_5"
  | "grade_6"
  | "grade_7"
  | "grade_8"
  | "grade_9"
  | "grade_10"
  | "grade_11"
  | "grade_12"
  | "university"
  | "other";

export type AssistantGender = "male" | "female" | "other" | "prefer_not_to_say";
export type AssistantApplicantGroup = "student" | "professional";

export interface AssistantContext {
  subject?: string | null;
  grade?: string | null;
  grade_level?: AssistantGradeLevel | null;
}

export interface AssistantChatRequest {
  message: string;
  context?: AssistantContext | null;
  reference_date?: string | null;
}

export interface AssistantTutorCard {
  profile_id: string;
  display_name: string;
  avatar_url?: string | null;
  gender?: AssistantGender | null;
  applicant_group?: AssistantApplicantGroup | null;
  profile_url: string;
}

export interface PolicyCitation {
  id: string;
  title: string;
  source: string;
  section: string;
  effective_date: string;
  version: string;
  excerpt: string;
}

export interface LearnerStatusItem {
  kind: "tuition_request" | "engagement" | "support_ticket";
  id: string;
  title: string;
  status: string;
  summary: string;
  href: string;
}

export interface AssistantHandoff {
  filter_url?: string | null;
  subject?: string | null;
  grade?: string | null;
  grade_level?: string | null;
  support_url?: string | null;
  sign_in_required: boolean;
  sign_in_url?: string | null;
}

export type AssistantIntent =
  | "tutor_search"
  | "policy_answer"
  | "learner_status_lookup"
  | "clarify"
  | "out_of_scope";

export type AssistantStatus =
  | "ok"
  | "clarify"
  | "no_results"
  | "policy_not_found"
  | "out_of_scope"
  | "auth_required"
  | "role_forbidden";

export interface AssistantChatResponse {
  intent: AssistantIntent;
  status: AssistantStatus;
  reply: string;
  criteria: AssistantContext;
  result_count: number;
  unfiltered_preferences_note?: string | null;
  tutors: AssistantTutorCard[];
  policy_citations: PolicyCitation[];
  learner_items: LearnerStatusItem[];
  handoff: AssistantHandoff;
  tools_invoked: string[];
}

export interface AssistantErrorPayload {
  code: string;
  message: string;
  criteria?: AssistantContext | null;
}

const VN_PHONE_RE = /(?<!\d)(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?!\d)/;
const EMAIL_RE = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/;
const CCCD_12_RE = /(?<!\d)\d{12}(?!\d)/;

export function hasPrivateIdentifier(text: string): "email" | "cccd" | "phone" | null {
  if (EMAIL_RE.test(text)) return "email";
  if (CCCD_12_RE.test(text)) return "cccd";
  if (VN_PHONE_RE.test(text)) return "phone";
  return null;
}

export function validateAssistantMessage(raw: string): {
  trimmed: string | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    return {
      trimmed: null,
      error: "Hãy nhập từ 2 đến 500 ký tự.",
    };
  }
  if (trimmed.length > 500) {
    return {
      trimmed: null,
      error: "Tin nhắn tối đa 500 ký tự. Vui lòng rút gọn nội dung cần hỏi.",
    };
  }
  const piiKind = hasPrivateIdentifier(trimmed);
  if (piiKind === "phone") {
    return {
      trimmed: null,
      error: "Tin nhắn bị từ chối vì chứa số điện thoại cá nhân. Vui lòng xóa số điện thoại trước khi gửi.",
    };
  }
  if (piiKind === "email") {
    return {
      trimmed: null,
      error: "Tin nhắn bị từ chối vì chứa địa chỉ email cá nhân. Vui lòng xóa email trước khi gửi.",
    };
  }
  if (piiKind === "cccd") {
    return {
      trimmed: null,
      error: "Tin nhắn bị từ chối vì chứa số CCCD 12 chữ số. Vui lòng xóa số CCCD trước khi gửi.",
    };
  }
  return { trimmed, error: null };
}

export function formatAssistantApplicantGroup(
  group: AssistantApplicantGroup | null | undefined
): string {
  if (group === "student") return "Sinh viên";
  if (group === "professional") return "Giáo viên";
  return "Gia sư đã xác minh";
}

export function formatAssistantGender(gender: AssistantGender | null | undefined): string {
  if (gender === "male") return "Nam";
  if (gender === "female") return "Nữ";
  if (gender === "other") return "Khác";
  if (gender === "prefer_not_to_say") return "Không muốn chia sẻ";
  return "Chưa cung cấp";
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function buildFilterHandoffUrl(criteria: AssistantContext | null | undefined): string {
  const sp = new URLSearchParams();
  if (criteria?.subject) sp.set("subject", criteria.subject);
  if (criteria?.grade_level) sp.set("grade_level", criteria.grade_level);
  const qs = sp.toString();
  return qs ? `/tutors?${qs}` : "/tutors";
}

export function buildLoginHandoffUrl(currentPath: string | null | undefined): string {
  const safePath =
    currentPath && currentPath.startsWith("/") && !currentPath.startsWith("//")
      ? currentPath
      : "/";
  return `/sign-in?next=${encodeURIComponent(safePath)}`;
}
