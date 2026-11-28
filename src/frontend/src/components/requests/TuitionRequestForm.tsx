"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Dialog } from "@/components/ui/Dialog";
import {
  ApiError,
  Draft,
  Tuition,
  days,
  dayNames,
  levels,
  levelName,
  money,
  estimate,
  validateDraft,
} from "@/lib/tuition";
import { Guard, useTuitionApi } from "./shared";
const blank = (): Draft => ({
  publication_key: "",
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
  session_minutes: null,
  slots: [{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }],
});
function Form() {
  const { profile } = useAuth();
  const router = useRouter();
  const call = useTuitionApi();
  const [d, setD] = useState<Draft>(blank);
  const [additionalText, setAdditionalText] = useState("");
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<
    "edit" | "review" | "saving" | "unknown" | "checking"
  >("edit");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [discard, setDiscard] = useState(false);
  const storageKey = `tb_tuition_draft_${profile!.id}`;
  useEffect(() => {
    let initial = { ...blank(), publication_key: crypto.randomUUID() };
    let unknown = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (
        saved?.draft &&
        Array.isArray(saved.draft.slots) &&
        typeof saved.draft.publication_key === "string"
      ) {
        initial = { ...initial, ...saved.draft };
        unknown = Boolean(saved.unknown);
      }
    } catch {}
    if (initial.learning_mode === "online")
      initial = {
        ...initial,
        full_address: "",
        public_street: "",
        district: "",
        public_area: "",
      };
    setD(initial);
    setAdditionalText(initial.additional_subjects.join(", "));
    setPhase(unknown ? "unknown" : "edit");
    setReady(true);
  }, [storageKey]);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          draft: d,
          unknown: ["saving", "unknown", "checking"].includes(phase),
        }),
      );
    } catch {
      setNotice(
        "Không lưu được bản nháp trong tab này. Giữ trang mở cho tới khi xác nhận kết quả.",
      );
    }
  }, [d, phase, ready, storageKey]);
  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    const next = { ...d, [key]: value };
    if (key === "learning_mode" && value === "online")
      Object.assign(next, {
        full_address: "",
        public_street: "",
        district: "",
        public_area: "",
      });
    setD(next);
    setErrors((old) => {
      const all = validateDraft({
        ...next,
        sessions_per_week:
          next.schedule_type === "fixed"
            ? next.slots.length
            : next.sessions_per_week,
      });
      return Object.fromEntries(
        Object.keys(old)
          .filter((k) => all[k])
          .map((k) => [k, all[k]]),
      );
    });
  };
  const normalized = {
    ...d,
    sessions_per_week:
      d.schedule_type === "fixed" ? d.slots.length : d.sessions_per_week,
    session_minutes: d.schedule_type === "fixed" ? null : d.session_minutes,
  };
  const blur = (event: React.FocusEvent<HTMLFieldSetElement>) => {
    const key =
      event.target.id.replace("field-", "") ||
      (event.target.closest("#field-slots") ? "slots" : "");
    if (!key) return;
    const found = validateDraft(normalized);
    setErrors((old) => {
      const next = { ...old };
      if (found[key]) next[key] = found[key];
      else delete next[key];
      return next;
    });
  };
  const fieldError = (key: string) =>
    errors[key] ? (
      <span id={`error-${key}`} className="tuition-field-error" role="status">
        {errors[key]}
      </span>
    ) : null;
  const review = () => {
    const found = validateDraft(normalized);
    setErrors(found);
    if (!Object.keys(found).length) {
      setPhase("review");
      setNotice("");
    } else
      requestAnimationFrame(() =>
        document.getElementById("form-errors")?.focus(),
      );
  };
  const saved = (row: Tuition) => {
    sessionStorage.removeItem(storageKey);
    router.replace(`/requests/${row.id}`);
  };
  const submit = async () => {
    if (phase !== "review") return;
    setPhase("saving");
    setNotice("");
    try {
      const row = await call<Tuition>(
        "/api/tuition-requests",
        { method: "POST", body: normalized },
        true,
      );
      saved(row);
    } catch (e) {
      const definitive =
        e instanceof ApiError && [400, 401, 403, 409, 422].includes(e.status);
      setPhase(definitive ? "edit" : "unknown");
      setNotice(
        e instanceof ApiError
          ? e.message
          : "Mất kết nối. Chưa rõ yêu cầu đã được ghi nhận hay chưa.",
      );
    }
  };
  const check = async () => {
    setPhase("checking");
    try {
      const rows = await call<Tuition[]>(
        `/api/my/tuition-requests?publication_key=${encodeURIComponent(d.publication_key)}`,
        {},
        true,
      );
      if (rows.length) saved(rows[0]);
      else {
        setNotice(
          "Chưa tìm thấy kết quả đã ghi nhận. Có thể thử gửi lại với cùng mã đăng; hệ thống sẽ trả bản gốc nếu lần trước hoàn tất muộn.",
        );
        setPhase("review");
      }
    } catch {
      setPhase("unknown");
      setNotice(
        "Chưa kiểm tra được kết quả. Giữ nguyên mã đăng và thử kiểm tra lại sau.",
      );
    }
  };
  if (!ready) return <p role="status">Đang tải bản nháp…</p>;
  return (
    <section className="tuition-form py-8 max-w-[720px] mx-auto space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Đăng yêu cầu học</h1>
      <p>
        Điền thông tin, xem lại rồi xác nhận đăng. Bản nháp chỉ được lưu trong
        tab này cho tài khoản hiện tại.
      </p>
      {notice && (
        <p role="status" className="border p-4 rounded-[var(--radius-card)]">
          {notice}
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <div
          id="form-errors"
          tabIndex={-1}
          role="alert"
          className="border border-[var(--error-line)] p-4 rounded-[var(--radius-card)]"
        >
          <p className="font-bold">Kiểm tra các mục sau:</p>
          <ul>
            {Object.entries(errors).map(([k, v]) => (
              <li key={k}>
                <a className="underline" href={`#field-${k}`}>
                  {v}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {["unknown", "checking"].includes(phase) && (
        <div className="space-y-3 border p-4 rounded-[var(--radius-card)]">
          <p>
            Chưa xác định kết quả đăng. Đừng tạo yêu cầu mới cho cùng nội dung.
          </p>
          <p className="break-all">Mã đăng: {d.publication_key}</p>
          <button
            className="shared-button"
            disabled={phase === "checking"}
            onClick={check}
          >
            Kiểm tra kết quả
          </button>
        </div>
      )}
      {phase === "review" ? (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Xem lại trước khi đăng</h2>
          <p>
            {d.title} · {[d.subject, ...d.additional_subjects].join(", ")} ·{" "}
            {levelName(d.grade)}
          </p>
          <p>
            {money(d.budget)}/{d.price_unit === "hour" ? "giờ" : "buổi"} ·{" "}
            {normalized.sessions_per_week} buổi/tuần · Ước tính{" "}
            {money(estimate(normalized))}/4 tuần
          </p>
          <p>
            {d.learning_mode === "online"
              ? "Trực tuyến"
              : [d.public_street, d.district, d.public_area]
                  .filter(Boolean)
                  .join(", ")}
          </p>
          {d.learning_mode === "in_person" && (
            <p>
              <strong>Địa chỉ riêng, không công khai:</strong> {d.full_address}
            </p>
          )}
          <p>
            {d.schedule_type === "fixed"
              ? "Lịch cố định"
              : "Khung rảnh linh hoạt"}
          </p>
          {d.slots.map((s, i) => (
            <p key={i}>
              {dayNames[days.indexOf(s.day_of_week)]}: {s.start_time}–
              {s.end_time}
            </p>
          ))}
          {[
            ["student_information", "Thông tin học viên (công khai)"],
            ["tutor_requirements", "Yêu cầu gia sư (công khai)"],
            ["student_notes", "Mục tiêu học tập (công khai)"],
          ].map(([k, label]) => (
            <div key={k}>
              <p className="font-bold">{label}</p>
              <p>{(d[k as keyof Draft] as string) || "Không cung cấp thêm"}</p>
            </div>
          ))}
          <p>
            Thông tin học viên, yêu cầu và mục tiêu ở trên sẽ công khai. Không
            đăng số nhà, email hoặc điện thoại.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              className="shared-button secondary"
              onClick={() => setPhase("edit")}
            >
              Quay lại sửa
            </button>
            <button
              className="shared-button secondary"
              onClick={() => setDiscard(true)}
            >
              Hủy
            </button>
            <button className="shared-button" onClick={submit}>
              Xác nhận đăng
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            review();
          }}
        >
          <fieldset
            onBlur={blur}
            disabled={phase !== "edit"}
            className="space-y-5"
          >
            {[
              ["title", "Tiêu đề"],
              ["subject", "Môn chính"],
            ].map(([k, label]) => (
              <label key={k} className="block">
                {label}
                <input
                  required
                  id={`field-${k}`}
                  aria-invalid={Boolean(errors[k])}
                  aria-describedby={errors[k] ? `error-${k}` : undefined}
                  maxLength={k === "title" ? 200 : 100}
                  value={d[k as "title" | "subject"]}
                  onChange={(e) =>
                    change(k as "title" | "subject", e.target.value)
                  }
                />
                {fieldError(k)}
              </label>
            ))}
            <label className="block">
              Môn bổ sung, cách nhau bằng dấu phẩy
              <input
                id="field-additional_subjects"
                value={additionalText}
                onChange={(e) => {
                  setAdditionalText(e.target.value);
                  change(
                    "additional_subjects",
                    e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  );
                }}
              />
              {fieldError("additional_subjects")}
            </label>
            <label className="block">
              Cấp lớp
              <select
                id="field-grade"
                value={d.grade}
                onChange={(e) => change("grade", e.target.value)}
              >
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {levelName(l)}
                  </option>
                ))}
              </select>
              {fieldError("grade")}
            </label>
            <div className="grid sm:grid-cols-2 gap-4">
              <label>
                Học phí
                <input
                  required
                  id="field-budget"
                  aria-invalid={Boolean(errors.budget)}
                  aria-describedby={errors.budget ? "error-budget" : undefined}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={d.budget}
                  onChange={(e) => change("budget", e.target.value)}
                />
                {fieldError("budget")}
              </label>
              <label>
                Đơn vị
                <select
                  value={d.price_unit}
                  onChange={(e) =>
                    change("price_unit", e.target.value as Draft["price_unit"])
                  }
                >
                  <option value="hour">₫/giờ</option>
                  <option value="session">₫/buổi</option>
                </select>
              </label>
            </div>
            <label className="block">
              Hình thức
              <select
                value={d.learning_mode}
                onChange={(e) =>
                  change(
                    "learning_mode",
                    e.target.value as Draft["learning_mode"],
                  )
                }
              >
                <option value="online">Trực tuyến</option>
                <option value="in_person">Trực tiếp</option>
              </select>
            </label>
            {d.learning_mode === "in_person" && (
              <div className="space-y-4">
                {[
                  ["public_street", "Tên đường công khai, không ghi số nhà"],
                  ["district", "Quận/huyện công khai"],
                  ["public_area", "Khu vực công khai, tùy chọn"],
                  [
                    "full_address",
                    "Địa chỉ đầy đủ — chỉ bạn và luồng mở liên hệ có quyền xem",
                  ],
                ].map(([k, label]) => (
                  <label key={k} className="block">
                    {label}
                    <input
                      id={`field-${k}`}
                      aria-invalid={Boolean(errors[k])}
                      aria-describedby={errors[k] ? `error-${k}` : undefined}
                      required={k !== "public_area"}
                      value={d[k as "full_address"]}
                      onChange={(e) =>
                        change(k as "full_address", e.target.value)
                      }
                    />
                    {fieldError(k)}
                  </label>
                ))}
              </div>
            )}
            <label className="block">
              Thời gian mong muốn
              <select
                value={d.schedule_type}
                onChange={(e) =>
                  change(
                    "schedule_type",
                    e.target.value as Draft["schedule_type"],
                  )
                }
              >
                <option value="fixed">Lịch cố định</option>
                <option value="flexible">Khung rảnh linh hoạt</option>
              </select>
            </label>
            {d.schedule_type === "flexible" && (
              <div className="grid sm:grid-cols-2 gap-4">
                <label>
                  Số buổi/tuần
                  <input
                    required
                    type="number"
                    min={1}
                    max={7}
                    id="field-sessions_per_week"
                    value={d.sessions_per_week ?? ""}
                    onChange={(e) =>
                      change(
                        "sessions_per_week",
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                </label>
                <label>
                  Phút/buổi
                  <input
                    required
                    type="number"
                    min={1}
                    max={1440}
                    id="field-session_minutes"
                    value={d.session_minutes ?? ""}
                    onChange={(e) =>
                      change(
                        "session_minutes",
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                </label>
              </div>
            )}
            {fieldError("sessions_per_week")}
            {fieldError("session_minutes")}
            <div id="field-slots" className="space-y-3">
              <p>
                {d.schedule_type === "fixed"
                  ? "Mỗi khoảng là một buổi học; có thể khác thời lượng."
                  : "Khung rảnh để phối hợp, không phải tất cả đều được tính học phí."}
              </p>
              {d.slots.map((s, i) => (
                <div
                  key={i}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 border p-3 rounded-[var(--radius-card)]"
                >
                  <label>
                    Ngày
                    <select
                      value={s.day_of_week}
                      onChange={(e) =>
                        change(
                          "slots",
                          d.slots.map((v, n) =>
                            n === i ? { ...v, day_of_week: e.target.value } : v,
                          ),
                        )
                      }
                    >
                      {days.map((v, n) => (
                        <option key={v} value={v}>
                          {dayNames[n]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(["start_time", "end_time"] as const).map((k) => (
                    <label key={k}>
                      {k === "start_time" ? "Bắt đầu" : "Kết thúc"}
                      <input
                        type="time"
                        required
                        value={s[k]}
                        onChange={(e) =>
                          change(
                            "slots",
                            d.slots.map((v, n) =>
                              n === i ? { ...v, [k]: e.target.value } : v,
                            ),
                          )
                        }
                      />
                    </label>
                  ))}
                  <button
                    className="shared-button destructive self-end"
                    type="button"
                    onClick={() =>
                      change(
                        "slots",
                        d.slots.filter((_, n) => n !== i),
                      )
                    }
                  >
                    Xóa khoảng
                  </button>
                </div>
              ))}
              {fieldError("slots")}
              <button
                className="shared-button secondary"
                type="button"
                disabled={
                  d.slots.length >= (d.schedule_type === "fixed" ? 7 : 100)
                }
                onClick={() =>
                  change("slots", [
                    ...d.slots,
                    {
                      day_of_week: "monday",
                      start_time: "18:00",
                      end_time: "19:30",
                    },
                  ])
                }
              >
                Thêm khoảng
              </button>
            </div>
            <p>
              Ước tính 4 tuần:{" "}
              <strong>{money(Math.max(0, estimate(normalized)) || 0)}</strong>
            </p>
            {[
              ["student_information", "Thông tin học viên (công khai)"],
              ["tutor_requirements", "Yêu cầu gia sư (công khai)"],
              ["student_notes", "Mục tiêu học tập (công khai)"],
            ].map(([k, label]) => (
              <label key={k} className="block">
                {label}
                <textarea
                  id={`field-${k}`}
                  aria-invalid={Boolean(errors[k])}
                  aria-describedby={errors[k] ? `error-${k}` : undefined}
                  maxLength={1000}
                  value={d[k as "student_notes"]}
                  onChange={(e) => change(k as "student_notes", e.target.value)}
                />
                {fieldError(k)}
              </label>
            ))}
            <p>
              Không ghi địa chỉ đầy đủ hoặc thông tin liên hệ trong các trường
              công khai.
            </p>
            <div className="flex flex-wrap justify-between gap-3">
              <button
                type="button"
                className="shared-button ghost"
                onClick={() => setDiscard(true)}
              >
                Quay lại
              </button>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="shared-button secondary"
                  onClick={() => setDiscard(true)}
                >
                  Hủy
                </button>
                <button className="shared-button" type="submit">
                  Xem lại yêu cầu
                </button>
              </div>
            </div>
          </fieldset>
        </form>
      )}
      {phase === "saving" && <p role="status">Đang ghi nhận yêu cầu…</p>}
      {discard && (
        <Dialog title="Bỏ bản nháp?" onClose={() => setDiscard(false)}>
          <p>Nội dung chưa đăng trong tab này sẽ bị xóa.</p>
          <div className="flex flex-wrap gap-3 mt-4">
            <button
              className="shared-button secondary"
              onClick={() => setDiscard(false)}
            >
              Tiếp tục sửa
            </button>
            <button
              className="shared-button destructive"
              onClick={() => {
                sessionStorage.removeItem(storageKey);
                router.push("/requests");
              }}
            >
              Bỏ bản nháp
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
export function TuitionRequestForm() {
  return (
    <Guard mode="learner">
      <Form />
    </Guard>
  );
}
