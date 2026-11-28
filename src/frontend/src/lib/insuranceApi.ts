import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

export interface Engagement {
  id: string; tuition_request_id: string; learner_id: string; tutor_id: string;
  status: string; payment_plan: "prepaid" | "postpaid"; sessions_per_week: number; session_duration_minutes: number;
  tuition_amount_vnd: number; tuition_unit: "hour" | "session"; commission_rate: number; fee_due_vnd: number;
  official_start_date: string | null; selected_at: string; contact_released_at: string | null;
  request?: { title: string; schedule_type: "fixed" | "flexible" } | null;
  payment_obligations?: { id: string; kind: string; amount_due_vnd: number; status: string }[];
  payment_ledger?: { obligation_id: string; amount_received_vnd: number; status: string }[];
  deposit_refunds?: { approved_amount_vnd: number; status: string; completed_at: string | null }[];
}

const labels: Record<string, string> = {
  selected: "Đã chọn gia sư", awaiting_payment: "Chờ thanh toán", trial_pending: "Chờ học thử",
  awaiting_postpaid_fee: "Chờ đóng phí nhận lớp", assigned: "Đang học", cancelled: "Đã hủy", disputed: "Đang tranh chấp",
  prepaid_fee: "Phí nhận lớp trả trước", postpaid_deposit: "Tiền cọc", postpaid_fee: "Phí nhận lớp trả sau",
  pending: "Chờ xử lý", open: "Đang mở", paid: "Đã thanh toán", matched: "Đã đối soát",
  approved: "Đã duyệt", processing: "Đang xử lý", completed: "Đã hoàn tất", failed: "Thất bại",
  submitted: "Đã gửi", under_review: "Đang xét duyệt", rejected: "Từ chối", closed: "Đã đóng",
};
export const statusLabel = (status: string) => labels[status] || status;

export async function insuranceApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isSupabaseConfigured) throw new Error("Cần cấu hình Supabase để xem dữ liệu thật.");
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Phiên đăng nhập đã hết hạn.");
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { ...init, cache: "no-store", headers: {
      "Content-Type": "application/json", ...init.headers, Authorization: `Bearer ${session.access_token}`,
    }});
  } catch { throw new Error("Không kết nối được máy chủ."); }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(`${typeof body.detail === "string" ? body.detail : "Không thể xử lý yêu cầu."} (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export const vnd = (amount: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
