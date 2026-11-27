"use client";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Dialog } from "@/components/ui/Dialog";
import { SignInRequired } from "@/components/auth/SignInRequired";
import {
  Application,
  Tuition,
  days,
  dayNames,
  money,
  levelName,
  statusName,
} from "@/lib/tuition";
import { Guard, State, useResource, useTuitionApi } from "./shared";

export function RequestPanel({ row }: { row: Tuition }) {
  return (
    <div className="space-y-3">
      <p className="font-bold">
        {statusName(row.status)} · {levelName(row.grade)}
      </p>
      <p>Môn học: {[row.subject, ...row.additional_subjects].join(", ")}</p>
      <p>
        {row.learning_mode === "online"
          ? "Học trực tuyến"
          : `Học trực tiếp · ${[row.public_street, row.district, row.public_area].filter(Boolean).join(", ")}`}
      </p>
      <p>
        <strong>
          {money(row.budget)}/{row.price_unit === "hour" ? "giờ" : "buổi"}
        </strong>{" "}
        · {row.sessions_per_week} buổi/tuần
      </p>
      <p>
        {row.schedule_type === "fixed"
          ? "Lịch cố định, thời lượng theo từng khoảng bên dưới"
          : "Khung rảnh linh hoạt"}
        {row.schedule_type === "flexible"
          ? ` · ${row.session_minutes} phút/buổi`
          : ""}
      </p>
      <ul>
        {row.slots.map((s, i) => (
          <li key={i}>
            {dayNames[days.indexOf(s.day_of_week)]}: {s.start_time.slice(0, 5)}–
            {s.end_time.slice(0, 5)}
          </li>
        ))}
      </ul>
      <p>Ước tính 4 tuần: {money(row.monthly_estimate)}</p>
      <dl className="space-y-2">
        {[
          ["Thông tin học viên", row.student_information],
          ["Yêu cầu gia sư", row.tutor_requirements],
          ["Mục tiêu học tập", row.student_notes],
        ].map(([label, v]) => (
          <div key={label}>
            <dt className="font-bold">{label}</dt>
            <dd className="whitespace-pre-wrap break-words">
              {v || "Không cung cấp thêm"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
function List({ owned = false }: { owned?: boolean }) {
  const [page, setPage] = useState(0);
  const [subject, setSubject] = useState("");
  const [filter, setFilter] = useState("");
  const { data, error, loading, reload } = useResource<Tuition[]>(
    `${owned ? "/api/my/tuition-requests" : "/api/tuition-requests"}?limit=20&offset=${page * 20}${filter ? "&subject=" + encodeURIComponent(filter) : ""}`,
    owned,
  );
  return (
    <section className="py-8 space-y-6">
      <div className="flex flex-wrap justify-between gap-4">
        <h1 className="text-2xl md:text-3xl font-bold">
          {owned ? "Yêu cầu học của tôi" : "Bảng tin lớp"}
        </h1>
        {owned && (
          <Link href="/requests/new" className="shared-button">
            Đăng yêu cầu học
          </Link>
        )}
      </div>
      {!owned && (
        <form
          className="tuition-filters flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setFilter(subject);
          }}
        >
          <label>
            Môn học
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>
          <button className="shared-button">Lọc</button>
          <button
            type="button"
            className="shared-button secondary"
            onClick={() => {
              setSubject("");
              setFilter("");
              setPage(0);
            }}
          >
            Xóa bộ lọc
          </button>
        </form>
      )}
      <State
        loading={loading}
        error={error}
        empty={data?.length === 0}
        retry={reload}
      />
      <div className="grid md:grid-cols-2 gap-5">
        {data?.map((row) => (
          <article
            key={row.id}
            className="border border-t-4 border-t-[#214aa5] rounded-xl p-5 space-y-4"
          >
            <h2 className="text-xl font-bold">
              <Link href={`${owned ? "/requests" : "/classes"}/${row.id}`}>
                {row.title}
              </Link>
            </h2>
            <RequestPanel row={row} />
            <Link
              className="shared-button secondary"
              href={`${owned ? "/requests" : "/classes"}/${row.id}`}
            >
              {owned ? "Xem yêu cầu và ứng viên" : "Xem lớp và ứng tuyển"}
            </Link>
          </article>
        ))}
      </div>
      <div className="flex gap-3 items-center">
        <button
          className="shared-button secondary"
          disabled={!page || loading}
          onClick={() => setPage((n) => n - 1)}
        >
          Trang trước
        </button>
        <span>Trang {page + 1}</span>
        <button
          className="shared-button secondary"
          disabled={loading || !data || data.length < 20}
          onClick={() => setPage((n) => n + 1)}
        >
          Trang sau
        </button>
      </div>
    </section>
  );
}
export function MyRequests() {
  return (
    <Guard mode="learner">
      <List owned />
    </Guard>
  );
}
export function ClassBoard() {
  return <List />;
}
function Detail({
  id,
  owned = false,
  applicationId,
}: {
  id: string;
  owned?: boolean;
  applicationId?: string;
}) {
  const resource = useResource<Tuition>(
    applicationId
      ? `/api/my/applications/${applicationId}/request`
      : owned
        ? `/api/my/tuition-requests/${id}`
        : `/api/tuition-requests/${id}`,
    owned || Boolean(applicationId),
  );
  const { profile } = useAuth();
  const call = useTuitionApi();
  const [action, setAction] = useState<"apply" | "close" | null>(null);
  const [signin, setSignin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [reason, setReason] = useState("");
  const [applied, setApplied] = useState(false);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const perform = async () => {
    if (!action) return;
    setBusy(true);
    setNotice("");
    try {
      await call(
        `/api/tuition-requests/${id}/${action}`,
        { method: "POST", body: action === "close" ? { reason } : {} },
        true,
      );
      if (action === "apply") {
        setApplied(true);
        setNotice("Đã gửi ứng tuyển. Xem trạng thái trong Ứng tuyển của tôi.");
      } else {
        setNotice("Đã đóng tuyển. Dữ liệu và lịch sử được giữ lại.");
        resource.reload();
      }
      setAction(null);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Thao tác chưa hoàn tất.");
      setOutcomeUnknown(true);
      setAction(null);
      resource.reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="py-8 max-w-[900px] mx-auto space-y-6">
      <Link
        className="underline"
        href={
          applicationId ? "/applications" : owned ? "/requests" : "/classes"
        }
      >
        ← Quay lại danh sách
      </Link>
      <State
        loading={resource.loading}
        error={resource.error}
        empty={false}
        retry={resource.reload}
      />
      {resource.data && (
        <>
          <h1 className="text-2xl md:text-3xl font-bold">
            {resource.data.title}
          </h1>
          <RequestPanel row={resource.data} />
          {owned && (
            <div className="border rounded-xl p-4">
              <h2 className="font-bold">Địa chỉ riêng</h2>
              <p>{resource.data.full_address || "Không áp dụng"}</p>
            </div>
          )}
          {notice && (
            <p role="status" className="p-4 border rounded-xl">
              {notice}
            </p>
          )}
          {outcomeUnknown && (
            <div role="alert">
              <p>Kiểm tra trạng thái đã ghi nhận trước khi thử lại.</p>
              <Link
                className="shared-button secondary"
                href={owned ? "/requests" : "/applications"}
              >
                Kiểm tra {owned ? "yêu cầu" : "ứng tuyển"} của tôi
              </Link>
            </div>
          )}
          {owned ? (
            <>
              <button
                className="shared-button secondary"
                disabled={
                  busy || resource.data.status !== "available" || outcomeUnknown
                }
                onClick={() => setAction("close")}
              >
                Đóng tuyển gia sư
              </button>
              <p>
                Đóng tuyển không hủy lớp đã chọn gia sư, học thử hoặc thanh
                toán.
              </p>
              <Queue id={id} onChange={resource.reload} />
            </>
          ) : (
            !applicationId && (
              <button
                className="shared-button"
                disabled={
                  busy ||
                  applied ||
                  resource.data.status !== "available" ||
                  outcomeUnknown
                }
                onClick={async () => {
                  if (!profile) {
                    setSignin(true);
                    return;
                  }
                  if (!profile.is_tutor || profile.active_role !== "tutor") {
                    setAction("apply");
                    return;
                  }
                  setBusy(true);
                  try {
                    const existing = await call<Application[]>(
                      `/api/my/applications?request_id=${encodeURIComponent(id)}`,
                      {},
                      true,
                    );
                    if (existing.length) {
                      setApplied(true);
                      setNotice(
                        `Bạn đã có đơn: ${statusName(existing[0].status)}. Xem Ứng tuyển của tôi để kiểm tra.`,
                      );
                    } else setAction("apply");
                  } catch (e) {
                    setNotice(
                      e instanceof Error
                        ? e.message
                        : "Chưa kiểm tra được đơn đã gửi.",
                    );
                    setOutcomeUnknown(true);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {applied ? "Đã gửi ứng tuyển" : "Ứng tuyển lớp này"}
              </button>
            )
          )}
        </>
      )}
      {signin && (
        <SignInRequired
          action="ứng tuyển lớp này"
          next={`/classes/${id}`}
          onClose={() => setSignin(false)}
        />
      )}
      {action && (
        <Dialog
          title={
            action === "apply" ? "Xác nhận ứng tuyển" : "Đóng tuyển gia sư"
          }
          onClose={() => {
            if (!busy) setAction(null);
          }}
        >
          {action === "apply" &&
          (!profile?.is_tutor || profile.active_role !== "tutor") ? (
            <p>
              Cần hồ sơ được duyệt và chuyển sang Gia sư trên thanh tài khoản.
              Sau đó mở lại thao tác ứng tuyển tại lớp này.
            </p>
          ) : (
            <>
              <p>
                {action === "apply"
                  ? "Gửi một đơn ứng tuyển đang chờ. Thao tác này chưa phân lớp, không đặt lịch học thử và không thanh toán."
                  : "Xác nhận đóng yêu cầu đang tuyển, chưa cam kết với ứng viên."}
              </p>
              {action === "close" && (
                <label className="tuition-form block mt-4">
                  Lý do đóng tuyển
                  <textarea
                    value={reason}
                    maxLength={1000}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
              )}
              <div className="flex gap-3 mt-4">
                <button
                  className="shared-button secondary"
                  disabled={busy}
                  onClick={() => setAction(null)}
                >
                  Quay lại
                </button>
                <button
                  className="shared-button"
                  disabled={busy || (action === "close" && !reason.trim())}
                  onClick={perform}
                >
                  {busy ? "Đang xử lý…" : "Xác nhận"}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </section>
  );
}
export function RequestDetail({ id }: { id: string }) {
  return (
    <Guard mode="learner">
      <Detail id={id} owned />
    </Guard>
  );
}
export function ClassDetail({ id }: { id: string }) {
  return <Detail id={id} />;
}
export function ApplicantRequest({ id }: { id: string }) {
  return (
    <Guard mode="tutor">
      <Detail id="" applicationId={id} />
    </Guard>
  );
}
function Queue({ id, onChange }: { id: string; onChange: () => void }) {
  const [page, setPage] = useState(0);
  const resource = useResource<Application[]>(
    `/api/tuition-requests/${id}/applications?limit=20&offset=${page * 20}`,
    true,
  );
  const call = useTuitionApi();
  const [selected, setSelected] = useState<Application | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = resource.data?.some((a) =>
    ["selected", "trial_scheduled", "assigned"].includes(a.status),
  );
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Ứng viên và hàng đợi dự bị</h2>
      <State
        loading={resource.loading}
        error={resource.error}
        empty={resource.data?.length === 0}
        retry={resource.reload}
      />
      {error && <p role="alert">{error}</p>}
      {resource.data?.map((a) => (
        <article className="border rounded-xl p-4 space-y-2" key={a.id}>
          <Link
            className="underline font-bold"
            href={`/tutors/${a.tutor_id}?return=${encodeURIComponent(`/requests/${id}`)}`}
          >
            {a.tutor_name || "Xem hồ sơ gia sư"}
          </Link>
          <p>{statusName(a.status)}</p>
          <p>
            {a.proposed_rate
              ? `${money(a.proposed_rate)}/${a.proposed_rate_unit === "hour" ? "giờ" : "buổi"}`
              : "Không đề xuất học phí riêng"}
          </p>
          <p>{a.note || "Không có ghi chú"}</p>
          <button
            className="shared-button secondary"
            disabled={busy || a.status !== "pending" || active}
            onClick={() => setSelected(a)}
          >
            Chọn ứng viên
          </button>
        </article>
      ))}
      <div className="flex gap-3">
        <button
          className="shared-button secondary"
          disabled={!page}
          onClick={() => setPage((n) => n - 1)}
        >
          Trước
        </button>
        <button
          className="shared-button secondary"
          disabled={!resource.data || resource.data.length < 20}
          onClick={() => setPage((n) => n + 1)}
        >
          Sau
        </button>
      </div>
      {selected && (
        <Dialog
          title="Chọn gia sư?"
          onClose={() => {
            if (!busy) setSelected(null);
          }}
        >
          <p>
            Chọn {selected.tutor_name || "ứng viên này"} chưa đồng nghĩa phân
            lớp. Các đơn khác tiếp tục chờ dự bị. Lịch thử, thanh toán và liên
            hệ được xử lý ở luồng tiếp theo.
          </p>
          <div className="flex gap-3 mt-4">
            <button
              className="shared-button secondary"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              Quay lại
            </button>
            <button
              className="shared-button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await call(
                    `/api/class-applications/${selected.id}/status`,
                    { method: "PATCH", body: { status: "selected" } },
                    true,
                  );
                  setError("Đã ghi nhận ứng viên được chọn.");
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Chưa xác định được kết quả; kiểm tra trạng thái trước khi thử lại.",
                  );
                } finally {
                  setSelected(null);
                  setBusy(false);
                  resource.reload();
                  onChange();
                }
              }}
            >
              {busy ? "Đang xử lý…" : "Xác nhận chọn"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
function Applications() {
  const [page, setPage] = useState(0);
  const resource = useResource<Application[]>(
    `/api/my/applications?limit=20&offset=${page * 20}`,
    true,
  );
  const call = useTuitionApi();
  const [item, setItem] = useState<Application | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <section className="py-8 space-y-5">
      <h1 className="text-2xl md:text-3xl font-bold">Ứng tuyển của tôi</h1>
      <Link href="/classes" className="shared-button secondary">
        Tìm lớp đang tuyển
      </Link>
      <State
        loading={resource.loading}
        error={resource.error}
        empty={resource.data?.length === 0}
        retry={resource.reload}
      />
      {notice && <p role="status">{notice}</p>}
      {resource.data?.map((a) => (
        <article key={a.id} className="border rounded-xl p-5 space-y-3">
          <h2 className="font-bold break-all">Yêu cầu {a.request_id}</h2>
          <p>{statusName(a.status)}</p>
          <p>{a.note}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              className="shared-button secondary"
              href={`/applications/${a.id}`}
            >
              Xem lớp
            </Link>
            {a.status === "pending" && (
              <button
                className="shared-button secondary"
                disabled={busy}
                onClick={() => setItem(a)}
              >
                Rút ứng tuyển
              </button>
            )}
            {["selected", "trial_scheduled", "assigned"].includes(a.status) && (
              <>
                <p>
                  Báo lịch và thanh toán được xử lý tại luồng nhận lớp. Các thao
                  tác này chưa được mở ở màn hình ứng tuyển.
                </p>
              </>
            )}
          </div>
        </article>
      ))}
      <div className="flex gap-3">
        <button
          className="shared-button secondary"
          disabled={!page}
          onClick={() => setPage((n) => n - 1)}
        >
          Trang trước
        </button>
        <button
          className="shared-button secondary"
          disabled={!resource.data || resource.data.length < 20}
          onClick={() => setPage((n) => n + 1)}
        >
          Trang sau
        </button>
      </div>
      {item && (
        <Dialog
          title="Rút ứng tuyển đang chờ?"
          onClose={() => {
            if (!busy) setItem(null);
          }}
        >
          <p>
            Đơn được rút vẫn được giữ trong lịch sử và không quay lại trạng thái
            chờ qua thao tác này.
          </p>
          <div className="flex gap-3 mt-4">
            <button
              className="shared-button secondary"
              disabled={busy}
              onClick={() => setItem(null)}
            >
              Quay lại
            </button>
            <button
              className="shared-button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await call(
                    `/api/class-applications/${item.id}/status`,
                    { method: "PATCH", body: { status: "withdrawn" } },
                    true,
                  );
                  setNotice("Đã rút ứng tuyển.");
                } catch (e) {
                  setNotice(
                    e instanceof Error
                      ? e.message
                      : "Chưa xác định kết quả, kiểm tra lại trạng thái.",
                  );
                } finally {
                  setBusy(false);
                  setItem(null);
                  resource.reload();
                }
              }}
            >
              {busy ? "Đang xử lý…" : "Xác nhận rút"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
export function MyApplications() {
  return (
    <Guard mode="tutor">
      <Applications />
    </Guard>
  );
}
