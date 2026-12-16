import { z } from "zod";

export type ApplicantGroup = "student" | "professional";
export type GenderOption = "male" | "female" | "other" | "prefer_not_to_say";
export type TeachingFormat = "online" | "in_person";
export type GradeLevel =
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

export type CredentialCategory =
  | "cccd_front"
  | "cccd_back"
  | "student_card"
  | "enrollment_cert"
  | "transcript"
  | "academic_material"
  | "degree_cert"
  | "employment_proof"
  | "experience_proof"
  | "new_subject_proof"
  | "teaching_proof";

export type ReviewStatus = "pending" | "approved" | "rejected";
export type TutorSuspensionReferralStatus = "pending" | "suspended" | "dismissed";
export type AdminQueueStatus = "pending" | "approved" | "rejected" | "suspended" | "all";
export type AdminQueueKind = "all" | "initial" | "revision" | "profile" | "referral";
export type RevisionKind = "profile_update" | "credential_update" | "combined";
export type MonitoringFilter = "monitoring" | "ended";

export const APPLICANT_GROUP_LABELS: Record<ApplicantGroup, string> = {
  student: "Học sinh / sinh viên",
  professional: "Giáo viên / người đi làm / ứng viên khác",
};

export const GENDER_LABELS: Record<GenderOption, string> = {
  male: "Nam",
  female: "Nữ",
  other: "Khác",
  prefer_not_to_say: "Không muốn chia sẻ",
};

export const TEACHING_FORMAT_LABELS: Record<TeachingFormat, string> = {
  online: "Học trực tuyến (Online)",
  in_person: "Dạy trực tiếp",
};

export const GRADE_LEVEL_OPTIONS: Array<{ value: GradeLevel; label: string }> = [
  { value: "grade_1", label: "Lớp 1" },
  { value: "grade_2", label: "Lớp 2" },
  { value: "grade_3", label: "Lớp 3" },
  { value: "grade_4", label: "Lớp 4" },
  { value: "grade_5", label: "Lớp 5" },
  { value: "grade_6", label: "Lớp 6" },
  { value: "grade_7", label: "Lớp 7" },
  { value: "grade_8", label: "Lớp 8" },
  { value: "grade_9", label: "Lớp 9" },
  { value: "grade_10", label: "Lớp 10" },
  { value: "grade_11", label: "Lớp 11" },
  { value: "grade_12", label: "Lớp 12" },
  { value: "university", label: "Đại học / Cao đẳng" },
  { value: "other", label: "Khác" },
];

export const GRADE_LEVEL_LABELS: Record<GradeLevel, string> = Object.fromEntries(
  GRADE_LEVEL_OPTIONS.map((item) => [item.value, item.label])
) as Record<GradeLevel, string>;

export const CREDENTIAL_CATEGORY_LABELS: Record<CredentialCategory, string> = {
  cccd_front: "CCCD mặt trước",
  cccd_back: "CCCD mặt sau",
  student_card: "Thẻ học sinh / sinh viên",
  enrollment_cert: "Giấy xác nhận đang theo học",
  transcript: "Bảng điểm",
  academic_material: "Tài liệu học tập liên quan",
  degree_cert: "Bằng cấp / chứng chỉ",
  employment_proof: "Giấy xác nhận công tác",
  experience_proof: "Minh chứng kinh nghiệm giảng dạy",
  new_subject_proof: "Minh chứng môn dạy mới",
  teaching_proof: "Bằng chứng dạy học / chứng nhận giảng dạy",
};

export const COMMON_SUBJECT_OPTIONS = [
  "Toán",
  "Ngữ văn",
  "Tiếng Anh",
  "Vật lý",
  "Hóa học",
  "Sinh học",
  "Lịch sử",
  "Địa lý",
  "Tin học",
  "IELTS",
];

/**
 * MVP teaching area presets scoped to Ho Chi Minh City districts.
 * The backend accepts arbitrary area strings, while the current MVP UI selects from these presets.
 */
export const COMMON_TEACHING_AREAS = [
  "Quận 1",
  "Quận 3",
  "Quận 4",
  "Quận 5",
  "Quận 6",
  "Quận 7",
  "Quận 8",
  "Quận 10",
  "Quận 11",
  "Quận 12",
  "Bình Thạnh",
  "Phú Nhuận",
  "Tân Bình",
  "Tân Phú",
  "Gò Vấp",
  "TP. Thủ Đức",
  "Bình Tân",
];

export const COMMON_TUTOR_INSTITUTIONS = [
  "Trường Đại học Khoa học Tự nhiên - ĐHQG TP.HCM",
  "Trường Đại học Bách khoa - ĐHQG TP.HCM",
  "Trường Đại học Sư phạm TP.HCM",
  "Trường Đại học Kinh tế TP.HCM",
  "Trường Đại học KHXH&NV - ĐHQG TP.HCM",
  "ĐH Bách khoa TP.HCM",
  "ĐH KHXH&NV TP.HCM",
  "ĐH Khoa học Tự nhiên TP.HCM",
];

export interface ExperienceItem {
  workplace: string;
  period: string;
  summary?: string;
}

export function resolveProfileExperienceItems(profile: {
  approved_has_experience?: boolean;
  approved_experience_items?: ExperienceItem[] | null;
  approved_experience_workplace?: string | null;
  approved_experience_period?: string | null;
  approved_experience_summary?: string | null;
}): ExperienceItem[] {
  const items = Array.isArray(profile.approved_experience_items)
    ? profile.approved_experience_items.filter(
        (it) => Boolean(it && (it.workplace?.trim() || it.period?.trim() || it.summary?.trim()))
      )
    : [];
  if (items.length > 0) return items;
  if (
    profile.approved_has_experience &&
    (profile.approved_experience_workplace?.trim() ||
      profile.approved_experience_period?.trim() ||
      profile.approved_experience_summary?.trim())
  ) {
    return [
      {
        workplace: profile.approved_experience_workplace?.trim() || "Kinh nghiệm giảng dạy",
        period: profile.approved_experience_period?.trim() || "Đã kê khai",
        summary: profile.approved_experience_summary?.trim() || "",
      },
    ];
  }
  return [];
}

export function formatFileSizeBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "1.0 MB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MAX_CREDENTIAL_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_CREDENTIAL_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export function formatCurrencyVnd(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "Chưa cập nhật";
  return `${new Intl.NumberFormat("vi-VN").format(amount)} ₫/giờ`;
}

export function formatGenderLabel(gender: GenderOption | null | undefined): string {
  if (!gender) return "Chưa cung cấp";
  return GENDER_LABELS[gender] || "Chưa cung cấp";
}

export function formatDateTimeVn(iso: string | null | undefined): string {
  if (!iso) return "Chưa có";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Chưa có";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Format an ISO timestamp or YYYY-MM-DD date string in Vietnam timezone (UTC+7 / Asia/Ho_Chi_Minh).
 * Date-only inputs append `+07:00` intentionally to avoid off-by-one-day shifts in other browser timezones.
 */
export function formatDateVn(iso: string | null | undefined): string {
  if (!iso) return "Chưa có";
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00+07:00` : iso);
  if (Number.isNaN(date.getTime())) return "Chưa có";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export interface StagedCredentialInput {
  category: CredentialCategory;
  target_subjects: string[];
  file_name: string;
  mime_type: "application/pdf" | "image/png" | "image/jpeg";
  file_size_bytes: number;
  checksum_sha256?: string | null;
  storage_provider?: "supabase" | "cloudflare_r2";
  storage_bucket?: string;
  storage_path: string;
  upload_operation_id?: string | null;
}

export interface CredentialMetadata extends StagedCredentialInput {
  id: string;
  is_active: boolean;
  created_at: string;
}

export interface ApplicationRecord {
  id: string;
  application_code: string;
  account_id: string;
  client_submission_id?: string | null;
  declared_full_name: string;
  application_phone: string;
  application_email: string;
  gender: GenderOption | null;
  tutor_avatar_url?: string | null;
  applicant_group: ApplicantGroup;
  institution: string;
  academic_details: string;
  proposed_subjects: string[];
  proposed_grade_levels: GradeLevel[];
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  bio: string;
  teaching_methods: string;
  strengths: string;
  has_experience: boolean;
  experience_workplace?: string | null;
  experience_period?: string | null;
  experience_summary?: string | null;
  status: ReviewStatus;
  review_version: number;
  reviewer_id?: string | null;
  reviewed_at?: string | null;
  rejection_feedback?: string | null;
  created_at: string;
  updated_at: string;
  credentials: CredentialMetadata[];
}

export interface TutorProfileRecord {
  id: string;
  account_id: string;
  tutor_code?: string | null;
  tutor_avatar_url?: string | null;
  declared_full_name?: string | null;
  verification_status: "verified" | "suspended";
  current_application_id?: string | null;
  verified_at?: string | null;
  verified_by?: string | null;
  is_public: boolean;
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  draft_teaching_areas: string[];
  approved_applicant_group: ApplicantGroup;
  approved_gender?: GenderOption | null;
  approved_institution: string;
  approved_academic_details: string;
  approved_subjects: string[];
  approved_grade_levels: GradeLevel[];
  approved_bio: string;
  approved_teaching_methods: string;
  approved_strengths: string;
  approved_has_experience: boolean;
  approved_experience_workplace?: string | null;
  approved_experience_period?: string | null;
  approved_experience_summary?: string | null;
  approved_experience_items?: ExperienceItem[];
  suspended_reason?: string | null;
  suspended_at?: string | null;
  suspended_by?: string | null;
  reinstated_at?: string | null;
  reinstated_by?: string | null;
  suspension_version?: number;
  last_suspension_op_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TutorSuspensionState {
  verification_status: "verified" | "suspended";
  suspended_reason?: string | null;
  suspended_at?: string | null;
  suspended_by_display?: string | null;
  reinstated_at?: string | null;
  suspension_version: number;
}

export interface RevisionRecord {
  id: string;
  tutor_profile_id: string;
  account_id: string;
  revision_kind: RevisionKind;
  moderated_only?: boolean;
  review_version: number;
  proposed_applicant_group?: ApplicantGroup | null;
  proposed_declared_full_name?: string | null;
  proposed_gender?: GenderOption | null;
  proposed_institution?: string | null;
  proposed_academic_details?: string | null;
  proposed_subjects: string[];
  proposed_grade_levels: GradeLevel[];
  proposed_bio: string;
  proposed_teaching_methods: string;
  proposed_strengths: string;
  proposed_has_experience: boolean;
  proposed_experience_workplace?: string | null;
  proposed_experience_period?: string | null;
  proposed_experience_summary?: string | null;
  proposed_tutor_avatar_url?: string | null;
  status: ReviewStatus;
  reviewer_id?: string | null;
  reviewed_at?: string | null;
  rejection_feedback?: string | null;
  created_at: string;
  updated_at: string;
  credentials: CredentialMetadata[];
}

export interface VerificationStatusResponse {
  has_application: boolean;
  is_verified_tutor: boolean;
  current_verification: ApplicationRecord | null;
  tutor_profile: TutorProfileRecord | null;
  update_revision: RevisionRecord | null;
  suspension?: TutorSuspensionState | null;
}

export interface OperationStatusResponse {
  operation_id: string;
  state: "recorded" | "not_found";
  resource_type?: "application" | "profile" | "revision" | "credential" | "referral" | null;
  resource_id?: string | null;
  status?: string | null;
  review_version?: number | null;
  summary?: string | null;
}

export interface MyTutorProfileResponse {
  display_name: string;
  avatar_url: string;
  declared_full_name?: string;
  application_phone?: string;
  application_email?: string;
  verified_credentials?: CredentialMetadata[];
  profile: TutorProfileRecord;
  pending_revision: RevisionRecord | null;
  latest_rejected_revision: RevisionRecord | null;
}

export interface PublicTutorSummary {
  profile_id: string;
  account_id: string;
  tutor_code?: string | null;
  display_name: string;
  avatar_url: string;
  tutor_avatar_url?: string | null;
  approved_applicant_group: ApplicantGroup;
  approved_gender?: GenderOption | null;
  approved_institution: string;
  approved_academic_details: string;
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  approved_subjects: string[];
  approved_grade_levels: GradeLevel[];
  approved_bio: string;
  approved_teaching_methods: string;
  approved_strengths: string;
  approved_has_experience: boolean;
  approved_experience_workplace?: string | null;
  approved_experience_period?: string | null;
  approved_experience_summary?: string | null;
  approved_experience_items?: ExperienceItem[];
  verified_at?: string | null;
  updated_at?: string | null;
  rating_avg?: number | null;
  rating_count?: number;
  is_featured_tutor?: boolean;
  reviews?: Array<{
    id: string;
    reviewer_masked_name: string;
    stars: number;
    comment?: string | null;
    created_at: string;
    updated_at: string;
    is_edited: boolean;
  }> | null;
}

export interface AdminTutorProfileSummary {
  id: string;
  account_id: string;
  tutor_code?: string | null;
  tutor_avatar_url?: string | null;
  declared_full_name?: string | null;
  account_display_name: string;
  verification_status: "verified" | "suspended";
  is_public: boolean;
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  approved_applicant_group: ApplicantGroup;
  approved_gender?: GenderOption | null;
  approved_institution: string;
  approved_academic_details: string;
  approved_subjects: string[];
  approved_grade_levels: GradeLevel[];
  approved_bio: string;
  approved_teaching_methods: string;
  approved_strengths: string;
  approved_has_experience: boolean;
  approved_experience_workplace?: string | null;
  approved_experience_period?: string | null;
  approved_experience_summary?: string | null;
  approved_experience_items?: ExperienceItem[];
  suspended_reason?: string | null;
  suspended_at?: string | null;
  suspended_by_display?: string | null;
  reinstated_at?: string | null;
  reinstated_by_display?: string | null;
  reinstated_note?: string | null;
  suspension_version: number;
  last_suspension_op_id?: string | null;
  latest_application_id?: string | null;
  has_pending_revision: boolean;
}

export interface TutorSuspensionReferralItem {
  id: string;
  tutor_profile_id: string;
  account_id: string;
  tutor_display_name: string;
  source_ticket_id: string;
  reason_summary: string;
  status: TutorSuspensionReferralStatus;
  referred_by_display?: string | null;
  referred_at: string;
  decided_by_display?: string | null;
  decided_at?: string | null;
  decision_note?: string | null;
  review_version: number;
  last_decision_op_id?: string | null;
  deduplicated?: boolean | null;
}

export interface AdminSuspensionReferralDetailResponse {
  referral: TutorSuspensionReferralItem;
  profile: AdminTutorProfileSummary;
  source_dispute_url: string;
}

export interface AdminSuspensionDecisionResponse {
  profile_id: string;
  verification_status: "verified" | "suspended";
  suspension_version: number;
  decision_operation_id: string;
  suspended_reason?: string | null;
  suspended_at?: string | null;
  reinstated_at?: string | null;
  email_dispatched: boolean;
}

export interface AdminQueueResponse {
  initial_applications: ApplicationRecord[];
  profile_revisions: RevisionRecord[];
  suspended_profiles?: AdminTutorProfileSummary[];
  suspension_referrals?: TutorSuspensionReferralItem[];
  initial_total?: number;
  revision_total?: number;
  suspended_total?: number;
  referral_total?: number;
  limit?: number;
  offset?: number;
}

export interface AdminRevisionDetailResponse {
  revision: RevisionRecord;
  approved_profile: TutorProfileRecord;
  account_display_name: string;
  changed_fields: string[];
}

export interface ScheduleOverlapWarning {
  start_time: string;
  end_time: string;
  conflicting_class_title: string;
}

export interface ScheduleLessonEntry {
  entry_id: string;
  engagement_id: string;
  date: string;
  start_time: string;
  end_time: string;
  class_title: string;
  subject: string;
  grade: string;
  learner_display_name: string;
  learning_mode: TeachingFormat;
  schedule_type: string;
  payment_plan?: string | null;
  commission_rate?: number | null;
  monitoring_start_date?: string | null;
  monitoring_end_date?: string | null;
  monitoring_status: MonitoringFilter;
  lesson_type: "trial" | "official" | "unknown";
  status: "recorded" | "cancelled";
  overlap_warnings: ScheduleOverlapWarning[];
}

export interface AvailabilitySlotItem {
  day_of_week: string;
  start_time: string;
  end_time: string;
}

export interface UnresolvedClassItem {
  engagement_id: string;
  class_title: string;
  subject: string;
  grade: string;
  learner_display_name: string;
  request_availability_slots: AvailabilitySlotItem[];
}

export interface ScheduleSlotSegment {
  start_time: string;
  end_time: string;
  kind: "free" | "conflict";
  conflicting_classes: string[];
}

export interface AvailabilityOverlayEntry {
  engagement_id: string;
  date: string;
  start_time: string;
  end_time: string;
  segments: ScheduleSlotSegment[];
}

export interface ReportableClassItem {
  engagement_id: string;
  class_title: string;
  subject: string;
  grade: string;
  learner_display_name: string;
  payment_plan?: string | null;
  commission_rate?: number | null;
  schedule_type: string;
  contact_released_at: string;
}

export interface TutorScheduleResponse {
  timezone: string;
  week_start: string;
  week_end: string;
  monitoring_filter: MonitoringFilter;
  lessons: ScheduleLessonEntry[];
  unresolved_classes: UnresolvedClassItem[];
  availability_overlays: AvailabilityOverlayEntry[];
  reportable_classes: ReportableClassItem[];
}

export const step1Schema = z.object({
  declared_full_name: z.string().trim().min(2, "Vui lòng nhập họ và tên theo CCCD."),
  application_phone: z.string().trim().min(8, "Vui lòng nhập số điện thoại liên hệ hợp lệ."),
  application_email: z.string().trim().email("Vui lòng nhập email liên hệ hợp lệ."),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).nullable().optional(),
  applicant_group: z.enum(["student", "professional"]),
  institution: z.string().trim().min(2, "Vui lòng nhập tên trường học hoặc đơn vị công tác."),
  academic_details: z.string().trim().min(2, "Vui lòng mô tả thông tin học tập hoặc chuyên môn."),
});

export const step2Schema = z
  .object({
    proposed_subjects: z.array(z.string().trim().min(1)).min(1, "Vui lòng chọn ít nhất một môn giảng dạy."),
    proposed_grade_levels: z.array(z.string()).min(1, "Vui lòng chọn ít nhất một khối lớp."),
    teaching_formats: z.array(z.enum(["online", "in_person"])).min(1, "Vui lòng chọn ít nhất một hình thức dạy."),
    teaching_areas: z.array(z.string()),
  })
  .superRefine((data, ctx) => {
    if (data.teaching_formats.includes("in_person") && data.teaching_areas.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["teaching_areas"],
        message: "Vui lòng chọn ít nhất một khu vực khi dạy trực tiếp.",
      });
    }
  });

export const step3Schema = z.object({
  bio: z.string().trim().min(10, "Phần giới thiệu bản thân cần ít nhất 10 ký tự."),
  teaching_methods: z.string().trim().min(10, "Phương pháp giảng dạy cần ít nhất 10 ký tự."),
  strengths: z.string().optional(),
});

export function validateStep4Credentials(
  applicantGroup: ApplicantGroup,
  hasExperience: boolean,
  experienceWorkplace: string,
  experiencePeriod: string,
  credentials: Array<{ category: CredentialCategory }>
): Record<string, string> {
  const errors: Record<string, string> = {};
  const cats = new Set(credentials.map((c) => c.category));

  if (!cats.has("cccd_front")) {
    errors.cccd_front = "Vui lòng tải ảnh CCCD mặt trước.";
  }
  if (!cats.has("cccd_back")) {
    errors.cccd_back = "Vui lòng tải ảnh CCCD mặt sau.";
  }

  if (applicantGroup === "student") {
    if (!cats.has("student_card") && !cats.has("enrollment_cert")) {
      errors.student_identity = "Vui lòng tải thẻ học sinh/sinh viên hoặc giấy xác nhận đang theo học.";
    }
    if (!cats.has("transcript") && !cats.has("academic_material")) {
      errors.academic_proof = "Vui lòng tải bảng điểm hoặc tài liệu học tập liên quan.";
    }
  } else {
    if (!cats.has("degree_cert") && !cats.has("employment_proof")) {
      errors.professional_proof = "Vui lòng tải bằng cấp, chứng chỉ hoặc giấy xác nhận công tác.";
    }
    if (hasExperience) {
      if (!experienceWorkplace.trim()) {
        errors.experience_workplace = "Vui lòng nhập nơi giảng dạy.";
      }
      if (!experiencePeriod.trim()) {
        errors.experience_period = "Vui lòng nhập thời gian giảng dạy.";
      }
      if (!cats.has("experience_proof")) {
        errors.experience_proof = "Vui lòng tải tệp xác nhận kinh nghiệm giảng dạy.";
      }
    }
  }
  return errors;
}
