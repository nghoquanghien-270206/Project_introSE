export type PriceUnit = "hour" | "session";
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

export type LearningMode = "in_person" | "online";
export type ScheduleType = "fixed" | "flexible";
export type TuitionStatus = "available" | "in_trial" | "assigned" | "cancelled";
export type ApplicationStatus =
  | "pending"
  | "selected"
  | "trial_scheduled"
  | "assigned"
  | "closed_unselected"
  | "withdrawn";
export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface ScheduleSlot {
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
}

export interface PreferredTutorSummary {
  profile_id: string;
  display_name: string;
  avatar_url: string;
}

export interface CreateTuitionRequestPayload {
  publication_key: string;
  title: string;
  subject: string;
  additional_subjects: string[];
  grade: GradeLevel;
  learning_mode: LearningMode;
  public_street: string;
  district: string;
  public_area: string;
  full_address: string;
  schedule_type: ScheduleType;
  sessions_per_week: number;
  session_minutes: number;
  budget: number;
  price_unit: "session";
  student_information: string;
  tutor_requirements: string;
  student_notes: string;
  schedule_slots: ScheduleSlot[];
  preferred_tutor_profile_id?: string | null;
}

export interface OwnedTuitionRequest {
  id: string;
  user_id: string;
  publication_key: string;
  title: string;
  subject: string;
  additional_subjects: string[];
  grade: GradeLevel;
  learning_mode: LearningMode;
  public_street: string;
  district: string;
  public_area: string;
  full_address: string;
  schedule_type: ScheduleType;
  sessions_per_week: number;
  session_minutes: number | null;
  budget: number;
  price_unit: PriceUnit;
  four_week_estimate_vnd: number | null;
  status: TuitionStatus;
  recruitment_paused_at?: string | null;
  recruitment_pause_reason?: string;
  closure_reason: string;
  closed_at: string | null;
  created_at: string;
  student_information: string;
  tutor_requirements: string;
  student_notes: string;
  schedule_slots: ScheduleSlot[];
  application_count: number;
  preferred_tutor_profile_id?: string | null;
  preferred_tutor?: PreferredTutorSummary | null;
  is_direct_booking?: boolean;
  direct_booking_expires_at?: string | null;
}

export const GRADE_OPTIONS: ReadonlyArray<{ value: GradeLevel; label: string }> = [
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
  { value: "university", label: "Đại học" },
  { value: "other", label: "Khác — Người đi làm / Học thêm" },
];

export const GRADE_LABEL_BY_VALUE: Record<GradeLevel, string> = Object.fromEntries(
  GRADE_OPTIONS.map((item) => [item.value, item.label]),
) as Record<GradeLevel, string>;

export const DAY_OPTIONS: ReadonlyArray<{ value: DayOfWeek; label: string; shortLabel: string }> = [
  { value: "monday", label: "Thứ 2", shortLabel: "T2" },
  { value: "tuesday", label: "Thứ 3", shortLabel: "T3" },
  { value: "wednesday", label: "Thứ 4", shortLabel: "T4" },
  { value: "thursday", label: "Thứ 5", shortLabel: "T5" },
  { value: "friday", label: "Thứ 6", shortLabel: "T6" },
  { value: "saturday", label: "Thứ 7", shortLabel: "T7" },
  { value: "sunday", label: "Chủ nhật", shortLabel: "CN" },
];

export const DAY_LABEL_BY_VALUE: Record<DayOfWeek, string> = Object.fromEntries(
  DAY_OPTIONS.map((item) => [item.value, item.label]),
) as Record<DayOfWeek, string>;

export const SUBJECT_OPTIONS: readonly string[] = [
  "Toán",
  "Ngữ văn",
  "Tiếng Anh",
  "Vật lý",
  "Hóa học",
  "Sinh học",
  "Tin học",
  "Lịch sử",
  "Địa lý",
  "IELTS",
];

export const CITY_OPTIONS: readonly string[] = [
  "TP. Hồ Chí Minh",
  "Hà Nội",
  "Đà Nẵng",
  "Cần Thơ",
  "Hải Phòng",
  "Bình Dương",
  "Đồng Nai",
];

export const DISTRICT_OPTIONS: readonly string[] = [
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
  "Gò Vấp",
  "Phú Nhuận",
  "Tân Bình",
  "Tân Phú",
  "Bình Tân",
  "Thủ Đức",
];

const AREA_ALIASES: Record<string, string> = {
  "tp. thủ đức": "Thủ Đức",
  "tp thủ đức": "Thủ Đức",
  "thành phố thủ đức": "Thủ Đức",
  "thủ đức": "Thủ Đức",
};

export function normalizeAreaName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return AREA_ALIASES[cleaned.toLowerCase()] || cleaned;
}

const SUBJECT_ALIASES: Record<string, string> = {
  "toán": "Toán",
  "toán học": "Toán",
  "ngữ văn": "Ngữ văn",
  "văn": "Ngữ văn",
  "tiếng anh": "Tiếng Anh",
  "anh văn": "Tiếng Anh",
  "vật lý": "Vật lý",
  "lý": "Vật lý",
  "hóa học": "Hóa học",
  "hóa": "Hóa học",
  "sinh học": "Sinh học",
  "tin học": "Tin học",
  "lịch sử": "Lịch sử",
  "địa lý": "Địa lý",
  "ielts": "IELTS",
};

export function normalizeSubjectName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return SUBJECT_ALIASES[cleaned.toLowerCase()] || cleaned;
}

export type TuitionStatusTone = "info" | "success" | "warning" | "neutral";

export const TUITION_STATUS_META: Record<
  TuitionStatus,
  { label: string; tone: TuitionStatusTone }
> = {
  available: { label: "Đang tuyển", tone: "info" },
  in_trial: { label: "Đang học thử", tone: "warning" },
  assigned: { label: "Đã giao lớp", tone: "success" },
  cancelled: { label: "Đã đóng", tone: "neutral" },
};

export interface PublicClassSummary {
  id: string;
  title: string;
  subject: string;
  additional_subjects: string[];
  grade: GradeLevel;
  learning_mode: LearningMode;
  public_street: string;
  district: string;
  public_area: string;
  schedule_type: ScheduleType;
  sessions_per_week: number;
  session_minutes: number | null;
  budget: number;
  price_unit: PriceUnit;
  four_week_estimate_vnd: number | null;
  status: TuitionStatus;
  recruitment_paused?: boolean;
  created_at: string;
  student_information: string;
  tutor_requirements: string;
  student_notes: string;
  is_direct_booking?: boolean;
  direct_booking_expires_at?: string | null;
  is_targeted_for_viewer?: boolean;
  schedule_slots: ScheduleSlot[];
}

export type PublicClassDetail = PublicClassSummary;

export interface PublicClassListResponse {
  items: PublicClassSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface ApplyClassPayload {
  note: string;
  proposed_rate: number | null;
  proposed_rate_unit: PriceUnit | null;
}

export interface ClassApplicationSummary {
  id: string;
  request_id: string;
  tutor_id: string;
  tutor_profile_id: string | null;
  tutor_display_name: string | null;
  note: string;
  proposed_rate: number | null;
  proposed_rate_unit: PriceUnit | null;
  status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
  selected_at: string | null;
  closed_by_assignment_id?: string | null;
}

export type ViewerEligibilityReason =
  | "ok"
  | "can_reapply"
  | "not_tutor_role"
  | "not_verified_tutor"
  | "self_owned"
  | "already_applied"
  | "recruitment_paused"
  | "class_not_available";

export interface ClassViewerState {
  can_apply: boolean;
  can_reapply?: boolean;
  reason: ViewerEligibilityReason;
  message: string;
  existing_application: ClassApplicationSummary | null;
  is_preferred_tutor?: boolean;
  is_direct_booking?: boolean;
  direct_booking_expires_at?: string | null;
  can_accept_direct?: boolean;
  can_decline_direct?: boolean;
  direct_engagement_id?: string | null;
}

export interface AcceptDirectClassResponse {
  engagement_id: string;
  request_id: string;
  redirect_path: string;
}

export interface DeclineDirectClassResponse {
  request_id: string;
  status: TuitionStatus;
  closure_reason: string;
}

export const AREA_FILTER_OPTIONS: readonly string[] = [
  "Thủ Đức",
  "Quận 1",
  "Quận 3",
  "Quận 5",
  "Quận 7",
  "Quận 10",
  "Bình Thạnh",
  "Gò Vấp",
  "Tân Bình",
  "Online",
];

export const APPLICATION_STATUS_META: Record<
  ApplicationStatus,
  { label: string; tone: "success" | "warning" | "neutral" | "danger" }
> = {
  pending: { label: "Đang chờ", tone: "warning" },
  selected: { label: "Đã được chọn", tone: "success" },
  trial_scheduled: { label: "Đang học thử", tone: "warning" },
  assigned: { label: "Đã nhận lớp", tone: "success" },
  closed_unselected: { label: "Đã đóng", tone: "neutral" },
  withdrawn: { label: "Đã rút đơn", tone: "neutral" },
};

export interface ApplicationClassContext {
  title: string;
  subject: string;
  additional_subjects: string[];
  grade: GradeLevel;
  learning_mode: LearningMode;
  public_street: string;
  district: string;
  public_area: string;
  schedule_type: ScheduleType;
  sessions_per_week: number;
  session_minutes: number | null;
  budget: number;
  price_unit: PriceUnit;
  four_week_estimate_vnd: number | null;
  status: TuitionStatus;
  recruitment_paused?: boolean;
}

export interface TutorApplicationItem extends ClassApplicationSummary {
  class_summary: ApplicationClassContext;
  can_withdraw: boolean;
  engagement_id: string | null;
  engagement_status: string | null;
}

export interface ReleasedEngagementContact {
  engagement_id: string;
  tuition_request_id: string;
  learner_display_name: string;
  learner_contact_phone: string;
  full_address: string;
  contact_released_at: string;
}

export interface CandidateQueueApplicant {
  id: string;
  request_id: string;
  tutor_id: string;
  tutor_profile_id: string | null;
  tutor_display_name: string;
  tutor_avatar_url: string | null;
  tutor_school: string | null;
  tutor_subjects: string[];
  tutor_areas: string[];
  note: string;
  proposed_rate: number | null;
  proposed_rate_unit: PriceUnit | null;
  status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
  selected_at: string | null;
  is_preferred_tutor?: boolean;
}

export interface CandidateQueueResponse {
  request_id: string;
  request_title: string;
  request_subject: string;
  request_grade: GradeLevel;
  request_learning_mode: LearningMode;
  request_schedule_type: ScheduleType;
  request_sessions_per_week: number;
  request_session_minutes: number | null;
  request_budget: number;
  request_price_unit: PriceUnit;
  request_four_week_estimate_vnd: number | null;
  request_status: TuitionStatus;
  request_recruitment_paused_at?: string | null;
  request_recruitment_pause_reason?: string;
  request_public_location: string;
  request_schedule_slots: ScheduleSlot[];
  has_active_selection: boolean;
  selected_application_id: string | null;
  engagement_id: string | null;
  engagement_status: string | null;
  reopenable_engagement_id?: string | null;
  released_contact: ReleasedEngagementContact | null;
  preferred_tutor_profile_id?: string | null;
  preferred_tutor?: PreferredTutorSummary | null;
  items: CandidateQueueApplicant[];
}

export interface CandidateSelectionResult {
  request_id: string;
  application_id: string;
  status: "selected";
  engagement_id: string | null;
  released_contact: ReleasedEngagementContact | null;
}

export interface AdminTuitionQueueItem {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  grade: GradeLevel;
  learning_mode: LearningMode;
  schedule_type: ScheduleType;
  sessions_per_week: number;
  session_minutes: number | null;
  budget: number;
  price_unit: PriceUnit;
  four_week_estimate_vnd: number | null;
  status: TuitionStatus;
  recruitment_paused_at?: string | null;
  recruitment_pause_reason?: string;
  public_location: string;
  application_count: number;
  pending_count: number;
  has_active_selection: boolean;
  preferred_tutor_profile_id?: string | null;
  preferred_tutor?: PreferredTutorSummary | null;
  created_at: string;
}

export interface AdminTuitionQueueListResponse {
  items: AdminTuitionQueueItem[];
}
