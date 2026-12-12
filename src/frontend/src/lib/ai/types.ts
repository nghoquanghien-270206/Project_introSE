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
  applicant_groups?: AssistantApplicantGroup[];
  teaching_area?: string | null;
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

export interface AssistantHandoff {
  filter_url?: string | null;
  subject?: string | null;
  grade?: string | null;
  grade_level?: string | null;
  applicant_groups?: AssistantApplicantGroup[];
  teaching_area?: string | null;
  unsupported_prefill_criteria?: string[];
  support_url?: string | null;
}

export type AssistantIntent =
  | "tutor_search"
  | "policy_answer"
  | "clarify"
  | "out_of_scope";

export type AssistantStatus =
  | "ok"
  | "clarify"
  | "no_results"
  | "policy_not_found"
  | "out_of_scope";

export interface AssistantChatResponse {
  intent: AssistantIntent;
  status: AssistantStatus;
  reply: string;
  criteria: AssistantContext;
  displayed_count: number;
  unfiltered_preferences_note?: string | null;
  tutors: AssistantTutorCard[];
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
      error: "Bạn vui lòng nhập từ 2 đến 500 ký tự nhé.",
    };
  }
  if (trimmed.length > 500) {
    return {
      trimmed: null,
      error: "Tin nhắn tối đa 500 ký tự. Bạn vui lòng rút gọn nội dung cần hỏi nhé.",
    };
  }
  const piiKind = hasPrivateIdentifier(trimmed);
  if (piiKind === "phone") {
    return {
      trimmed: null,
      error: "Bạn vui lòng xóa số điện thoại cá nhân trước khi gửi tin nhắn cho mình nhé.",
    };
  }
  if (piiKind === "email") {
    return {
      trimmed: null,
      error: "Bạn vui lòng xóa địa chỉ email cá nhân trước khi gửi tin nhắn cho mình nhé.",
    };
  }
  if (piiKind === "cccd") {
    return {
      trimmed: null,
      error: "Bạn vui lòng xóa số CCCD 12 chữ số trước khi gửi tin nhắn cho mình nhé.",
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
  if (criteria?.grade_level) sp.set("grade", criteria.grade_level);
  if (criteria?.teaching_area) sp.set("area", criteria.teaching_area);
  const qs = sp.toString();
  return qs ? `/tutors?${qs}` : "/tutors";
}

export function formatUnsupportedPrefillNotice(
  criteria: AssistantContext | null | undefined
): string | null {
  if (!criteria) return null;
  if (!criteria.applicant_groups || criteria.applicant_groups.length === 0) {
    return null;
  }
  const label =
    criteria.applicant_groups.length === 2
      ? "Sinh viên hoặc Giáo viên"
      : criteria.applicant_groups[0] === "student"
        ? "Sinh viên"
        : "Giáo viên";
  return `Dùng bộ lọc đã điền sẵn môn, lớp và khu vực; sang trang danh sách bạn nhớ kiểm tra thêm nhóm gia sư (${label}) nhé.`;
}

const HIDDEN_ROUTE_PREFIXES = [
  "/admin",
  "/tutor",
  "/tutors/schedule",
  "/tutors/register",
  "/verification-status",
  "/applications",
  "/transactions",
  "/messages",
] as const;

export function shouldHideAssistantWidget(params: {
  isLoading: boolean;
  isAdmin: boolean;
  mode: "learner" | "tutor";
  pathname: string | null | undefined;
}): boolean {
  if (params.isLoading || params.isAdmin || params.mode === "tutor") {
    return true;
  }
  const path = params.pathname || "";
  return HIDDEN_ROUTE_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}
