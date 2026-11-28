export type Slot = {
  day_of_week: string;
  start_time: string;
  end_time: string;
};
export type Tuition = {
  id: string;
  title: string;
  subject: string;
  additional_subjects: string[];
  grade: string;
  budget: string | number;
  price_unit: "hour" | "session";
  learning_mode: "online" | "in_person";
  public_street: string;
  district: string;
  public_area: string;
  student_information: string;
  tutor_requirements: string;
  student_notes: string;
  schedule_type: "fixed" | "flexible";
  sessions_per_week: number | null;
  session_minutes: number | null;
  slots: Slot[];
  status: string;
  monthly_estimate: string | number | null;
  full_address?: string;
  publication_key?: string;
  closure_reason?: string;
};
export type Application = {
  id: string;
  request_id: string;
  tutor_id: string;
  tutor_name?: string;
  request_title?: string;
  request_subject?: string;
  request_grade?: string;
  tutor_avatar_url?: string;
  tutor_profile_id?: string;
  tutor_qualification?: string;
  tutor_hourly_rate?: string;
  proposed_rate?: string;
  proposed_rate_unit: string;
  note: string;
  status: string;
  selected_at?: string;
};
export type Tutor = {
  id: string;
  profile_id: string;
  avatar_url?: string;
  applicant_group?: "student" | "professional";
  experience_workplace?: string;
  experience_period?: string;
  verified_at?: string;
  display_name: string;
  university: string;
  academic_details: string;
  hourly_rate: string;
  subjects: string[];
  grade_levels: string[];
  districts: string[];
  teaching_formats: string[];
  bio: string;
  teaching_methods?: string;
  strengths?: string;
  experience_summary?: string;
  rating: number | null;
  review_count: number | null;
};
export type Draft = Omit<
  Tuition,
  | "id"
  | "status"
  | "monthly_estimate"
  | "full_address"
  | "publication_key"
  | "closure_reason"
> & { publication_key: string; full_address: string };
export const days = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
export const dayNames = [
  "Thứ hai",
  "Thứ ba",
  "Thứ tư",
  "Thứ năm",
  "Thứ sáu",
  "Thứ bảy",
  "Chủ nhật",
];
export const levels = [
  ...Array.from({ length: 12 }, (_, i) => `grade_${i + 1}`),
  "university",
  "other",
];
export const levelName = (v: string) =>
  v.startsWith("grade_")
    ? `Lớp ${v.slice(6)}`
    : v === "university"
      ? "Đại học"
      : "Khác · Người đi làm / Học bổ sung";
export const money = (v: string | number | null) =>
  v === null
    ? "Chưa xác định"
    : new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
      }).format(Number(v));
export const statusName = (v: string) =>
  ({
    available: "Đang tuyển",
    in_trial: "Đang học thử",
    assigned: "Đã phân lớp",
    cancelled: "Đã đóng tuyển",
    pending: "Đang chờ",
    selected: "Được chọn",
    trial_scheduled: "Được chọn · Đã ghi nhận học thử",
    closed_unselected: "Đơn đã đóng · Không được chọn",
    withdrawn: "Đã rút đơn",
  })[v] || v;
export function newDraft(key: string): Draft {
  return {
    publication_key: key,
    title: "",
    subject: "",
    additional_subjects: [],
    grade: "grade_6",
    budget: "",
    price_unit: "hour",
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "",
    full_address: "",
    student_information: "",
    tutor_requirements: "",
    student_notes: "",
    schedule_type: "fixed",
    sessions_per_week: 1,
    session_minutes: 90,
    slots: [{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }],
  };
}
export function minutes(slot: Slot) {
  const value = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  return value(slot.end_time) - value(slot.start_time);
}
export function estimate(d: Draft) {
  const units =
    d.price_unit === "session"
      ? d.sessions_per_week || 0
      : d.schedule_type === "flexible"
        ? ((d.sessions_per_week || 0) * (d.session_minutes || 0)) / 60
        : d.slots.reduce((n, s) => n + minutes(s) / 60, 0);
  return Number(d.budget) * units * 4;
}
export function validateDraft(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (d.title.trim().length < 5 || d.title.length > 200)
    e.title = "Nhập tiêu đề 5–200 ký tự.";
  if (d.subject.trim().length < 2) e.subject = "Nhập môn học chính.";
  if (!levels.includes(d.grade)) e.grade = "Chọn cấp lớp hợp lệ.";
  if (!Number.isFinite(Number(d.budget)) || Number(d.budget) <= 0)
    e.budget = "Học phí phải lớn hơn 0.";
  if (
    d.learning_mode === "in_person" &&
    (!d.public_street.trim() || !d.district.trim() || !d.full_address.trim())
  )
    e.full_address = "Điền tên đường, quận và địa chỉ riêng.";
  if (d.slots.length === 0) e.slots = "Thêm ít nhất một khoảng thời gian.";
  for (let i = 0; i < d.slots.length; i++) {
    const a = d.slots[i];
    if (
      !days.includes(a.day_of_week) ||
      ![a.start_time, a.end_time].every((t) =>
        /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
      ) ||
      minutes(a) <= 0
    )
      e.slots = "Giờ kết thúc phải sau giờ bắt đầu, theo định dạng 24 giờ.";
    for (const b of d.slots.slice(i + 1))
      if (
        a.day_of_week === b.day_of_week &&
        a.start_time < b.end_time &&
        b.start_time < a.end_time
      )
        e.slots = "Các khoảng thời gian cùng ngày không được trùng nhau.";
  }
  if (
    d.schedule_type === "flexible" &&
    (!d.session_minutes ||
      !d.sessions_per_week ||
      d.sessions_per_week < 1 ||
      d.sessions_per_week > 7 ||
      d.slots.reduce(
        (n, s) => n + Math.floor(minutes(s) / (d.session_minutes || 1)),
        0,
      ) < d.sessions_per_week)
  )
    e.slots = "Khung rảnh chưa đủ số buổi/thời lượng dự định.";
  if (d.schedule_type === "fixed" && (d.slots.length < 1 || d.slots.length > 7))
    e.slots = "Lịch cố định cần từ 1 đến 7 buổi.";
  if (d.slots.length > 100) e.slots = "Tối đa 100 khung rảnh.";
  if (d.subject.length > 100) e.subject = "Môn chính tối đa 100 ký tự.";
  const subjects = [
    d.subject.trim().toLowerCase(),
    ...d.additional_subjects.map((s) => s.trim().toLowerCase()),
  ];
  if (
    d.additional_subjects.length > 20 ||
    d.additional_subjects.some((s) => s.trim().length < 2 || s.length > 100) ||
    new Set(subjects).size !== subjects.length
  )
    e.additional_subjects =
      "Tối đa 20 môn bổ sung, mỗi môn 2–100 ký tự, không trùng môn chính hoặc nhau.";
  for (const key of [
    "public_street",
    "district",
    "public_area",
    "full_address",
    "student_information",
    "tutor_requirements",
    "student_notes",
  ] as const)
    if (d[key].length > 1000) e[key] = "Tối đa 1.000 ký tự.";
  const values = [
    d.title,
    d.subject,
    ...d.additional_subjects,
    d.public_street,
    d.district,
    d.public_area,
    d.student_information,
    d.tutor_requirements,
    d.student_notes,
  ];
  if (
    values.some(
      (v) =>
        (d.full_address &&
          v.toLowerCase().includes(d.full_address.toLowerCase())) ||
        containsContact(v),
    )
  )
    e.student_notes =
      "Không đưa địa chỉ đầy đủ, email hoặc số điện thoại vào trường công khai.";
  return e;
}
export function containsContact(value: string) {
  return /[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|(?<!\w)(?:\+\d(?:[\s().-]*\d){7,14}|0[35789](?:[\s().-]*\d){8}|02(?:[\s().-]*\d){9})(?![\w\d])/.test(
    value,
  );
}
export function unknownOutcome(error: unknown) {
  return (
    !(error instanceof ApiError) || error.status >= 500 || error.status === 408
  );
}
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function api<T>(
  path: string,
  options: {
    token?: string;
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const res = await fetch(
    `${(process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "")}${path}`,
    {
      method: options.method || "GET",
      signal: options.signal,
      cache: "no-store",
      headers: {
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    },
  );
  if (!res.ok) {
    throw new ApiError(
      res.status,
      (
        {
          401: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.",
          403: "Tài khoản hoặc chế độ hiện tại chưa có quyền thao tác.",
          404: "Không tìm thấy dữ liệu hoặc bạn không có quyền xem.",
          409: "Dữ liệu đã thay đổi hoặc đơn đã tồn tại. Hãy kiểm tra lại trạng thái.",
          422: "Dữ liệu chưa hợp lệ. Kiểm tra thông tin đã nhập.",
          503: "Máy chủ chưa phản hồi được. Thao tác có thể đã được lưu; hãy kiểm tra kết quả trước khi gửi lại.",
        } as Record<number, string>
      )[res.status] || "Không thực hiện được thao tác. Vui lòng thử lại.",
    );
  }
  return res.json();
}
