"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileEdit, Sparkles, Trash2, Wand2 } from "lucide-react";

type DraftBadge = "Chưa có bản nháp" | "Bản nháp của bạn" | "Đã chọn bản này";

export default function TutorAiCvPage() {
  const [major, setMajor] = useState("Sư phạm Toán");
  const [subjects, setSubjects] = useState("Toán lớp 6–9");
  const [notes, setNotes] = useState(
    "Thích giải thích bằng ví dụ gần gũi. Có kinh nghiệm kèm học sinh ôn tập kiến thức nền. Kiên nhẫn, theo dõi tiến bộ từng buổi."
  );

  const [draft, setDraft] = useState("");
  const [hasDraft, setHasDraft] = useState(false);
  const [badge, setBadge] = useState<DraftBadge>("Chưa có bản nháp");
  const [edited, setEdited] = useState(false);
  const [sourceSnapshot, setSourceSnapshot] = useState("");

  const [notesError, setNotesError] = useState<string | null>(null);
  const [inputFeedback, setInputFeedback] = useState<{ text: string; kind: "info" | "success" | "error" } | null>(null);
  const [draftFeedback, setDraftFeedback] = useState<{ text: string; kind: "info" | "success" | "error" } | null>(null);
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);

  const requestCounter = useRef(0);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);

  const currentFingerprint = () => `${major.trim()}|${subjects.trim()}|${notes.trim()}`;

  const handleSourceChange = (field: "major" | "subjects" | "notes", value: string) => {
    if (field === "major") setMajor(value);
    if (field === "subjects") setSubjects(value);
    if (field === "notes") {
      setNotes(value);
      setNotesError(null);
    }

    const nextSnap =
      field === "major"
        ? `${value.trim()}|${subjects.trim()}|${notes.trim()}`
        : field === "subjects"
        ? `${major.trim()}|${value.trim()}|${notes.trim()}`
        : `${major.trim()}|${subjects.trim()}|${value.trim()}`;

    if (hasDraft && nextSnap !== sourceSnapshot) {
      setDraftFeedback({
        text: "Thông tin bạn cung cấp đã thay đổi. Hãy xem lại hoặc tạo bản nháp mới.",
        kind: "info",
      });
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNotes = notes.trim();

    if (trimmedNotes.length < 20) {
      setNotesError("Hãy viết ít nhất 20 ký tự về kinh nghiệm hoặc cách dạy của bạn.");
      notesRef.current?.focus();
      return;
    }

    const combined = `${major} ${subjects} ${trimmedNotes}`;
    if (/\b0\d{8,10}\b/.test(combined) || /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(combined)) {
      setNotesError("Vui lòng xóa số điện thoại, email hoặc thông tin liên hệ cá nhân trước khi tạo bản nháp.");
      notesRef.current?.focus();
      return;
    }

    if (edited && !window.confirm("Tạo lại sẽ thay bản nháp bạn đang sửa. Bạn có muốn tiếp tục?")) {
      return;
    }

    setNotesError(null);
    const currentId = ++requestCounter.current;
    const snap = currentFingerprint();
    setSourceSnapshot(snap);
    setLoading(true);
    setInputFeedback({ text: "Đang viết bản nháp cho bạn…", kind: "info" });

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
      const res = await fetch(`${apiBase}/api/ai/tutor-bio/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ major, subjects, notes: trimmedNotes }),
      });

      if (currentId !== requestCounter.current) return;
      if (!res.ok) throw new Error("Fallback to local");

      const data = await res.json();
      if (data.status === "rejected") {
        setInputFeedback({ text: data.notice, kind: "error" });
        return;
      }

      setDraft(data.draft_text);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (currentId !== requestCounter.current) return;

      const majorPart = major.trim() || "trong lĩnh vực giảng dạy";
      const subjectPart = subjects.trim() || "các môn học phù hợp";
      const localDraft = `Tôi có chuyên môn ${majorPart} và mong muốn đồng hành cùng học sinh học ${subjectPart}. ${trimmedNotes} Tôi luôn ưu tiên trao đổi rõ mục tiêu học tập ngay từ đầu và điều chỉnh phương pháp hướng dẫn theo tiến độ của từng học sinh.`;
      setDraft(localDraft);
    } finally {
      if (currentId === requestCounter.current) {
        setLoading(false);
      }
    }

    setHasDraft(true);
    setBadge("Bản nháp của bạn");
    setEdited(false);
    setApplied(false);
    setInputFeedback({ text: "Bản nháp đã sẵn sàng.", kind: "success" });
    setDraftFeedback({
      text: "Bản nháp do AI hỗ trợ · Hãy kiểm tra và sửa lại những thông tin chưa đúng trước khi dùng.",
      kind: "info",
    });
    setTimeout(() => draftRef.current?.focus(), 0);
  };

  const handleApply = () => {
    if (!draft.trim()) return;
    setBadge("Đã chọn bản này");
    setApplied(true);
    setDraftFeedback({
      text: "Đã chọn bản giới thiệu này. Bạn có thể lưu vào hồ sơ gia sư để hoàn tất.",
      kind: "success",
    });
  };

  const handleDiscard = () => {
    if (edited && !window.confirm("Bạn có chắc muốn bỏ bản nháp đã chỉnh sửa?")) return;
    requestCounter.current++;
    setLoading(false);
    setDraft("");
    setHasDraft(false);
    setBadge("Chưa có bản nháp");
    setEdited(false);
    setApplied(false);
    setDraftFeedback(null);
    setInputFeedback(null);
  };

  const handleClearInputs = () => {
    if (!window.confirm("Xóa toàn bộ thông tin bạn đã nhập?")) return;
    setMajor("");
    setSubjects("");
    setNotes("");
    setNotesError(null);
    setInputFeedback({ text: "Đã xóa nội dung nhập.", kind: "info" });
  };

  return (
    <div className="pb-16 pt-8 md:pt-12">
      <div className="mb-4 text-sm text-muted">
        <Link href="/" className="font-bold text-accent hover:underline">
          Trang chủ
        </Link>{" "}
        / Trợ lý viết giới thiệu gia sư
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-gold-line bg-warm p-6 shadow-sm md:p-8">
        <div
          className="absolute -right-12 -top-14 h-48 w-48 rounded-full border border-gold-line opacity-60"
          aria-hidden="true"
        />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-accent">
            <Sparkles size={16} /> Trợ lý viết giới thiệu
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
            Viết bản giới thiệu gia sư
          </h1>
          <p className="mt-2 leading-7 text-muted">
            Chia sẻ vài ghi chú về bản thân để nhận bản nháp chuyên nghiệp. Bạn có thể đọc và chỉnh sửa lại trước khi đưa vào hồ sơ.
          </p>
        </div>
      </section>

      {/* Hai cột: Nhập thông tin & Bản nháp gợi ý */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        {/* Cột trái */}
        <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-ink">Thông tin của bạn</h2>
          <p className="mt-1 text-sm text-muted">
            Viết những điều bạn muốn giới thiệu với phụ huynh và học viên. Không nhập số điện thoại, email hoặc thông tin giấy tờ.
          </p>

          <form onSubmit={handleGenerate} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="cv-major" className="block text-sm font-bold text-ink">
                Ngành học / chuyên môn
              </label>
              <input
                id="cv-major"
                type="text"
                maxLength={120}
                value={major}
                onChange={(e) => handleSourceChange("major", e.target.value)}
                placeholder="Ví dụ: Sư phạm Toán, Ngôn ngữ Anh..."
                className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cv-subjects" className="block text-sm font-bold text-ink">
                Môn và khối lớp muốn dạy
              </label>
              <input
                id="cv-subjects"
                type="text"
                maxLength={120}
                value={subjects}
                onChange={(e) => handleSourceChange("subjects", e.target.value)}
                placeholder="Ví dụ: Toán lớp 6–9"
                className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cv-notes" className="block text-sm font-bold text-ink">
                Ghi chú về kinh nghiệm, phương pháp, điểm mạnh <span className="text-red-500">*</span>
              </label>
              <textarea
                ref={notesRef}
                id="cv-notes"
                rows={4}
                maxLength={1200}
                required
                value={notes}
                onChange={(e) => handleSourceChange("notes", e.target.value)}
                placeholder="Ví dụ: Từng dạy kèm 2 năm, giải thích dễ hiểu, kiên nhẫn..."
                className="mt-1.5 w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
              {notesError && (
                <p role="alert" className="mt-1.5 text-xs font-bold text-red-600">
                  {notesError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                <Wand2 size={16} />
                {loading ? "Đang tạo bản nháp…" : "Tạo bản nháp"}
              </button>
              <button
                type="button"
                onClick={handleClearInputs}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-soft"
              >
                <Trash2 size={15} /> Xóa nội dung
              </button>
            </div>

            {inputFeedback && (
              <div
                role={inputFeedback.kind === "error" ? "alert" : "status"}
                className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                  inputFeedback.kind === "success"
                    ? "border-[#bbdecb] bg-[#e9f5ed] text-success"
                    : inputFeedback.kind === "error"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-line bg-soft text-ink"
                }`}
              >
                {inputFeedback.text}
              </div>
            )}
          </form>
        </section>

        {/* Cột phải */}
        <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-ink">Bản giới thiệu gợi ý</h2>
              <p className="mt-1 text-sm text-muted">
                Hãy đọc và sửa lại để mọi thông tin đều đúng với bạn.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                badge === "Đã chọn bản này"
                  ? "bg-[#e9f5ed] text-success"
                  : badge === "Bản nháp của bạn"
                  ? "border border-gold-line bg-warm text-ink"
                  : "border border-line bg-soft text-muted"
              }`}
            >
              {badge}
            </span>
          </div>

          {!hasDraft ? (
            <div className="mt-5 flex min-h-[210px] items-center justify-center rounded-xl border border-dashed border-line bg-soft p-6 text-center text-sm text-muted">
              Bản nháp sẽ xuất hiện ở đây sau khi bạn chọn “Tạo bản nháp”.
            </div>
          ) : (
            <div className="mt-5">
              <label htmlFor="cv-draft" className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <FileEdit size={15} className="text-accent" /> Chỉnh sửa bản giới thiệu
              </label>
              <textarea
                ref={draftRef}
                id="cv-draft"
                rows={7}
                maxLength={1600}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setEdited(true);
                  setApplied(false);
                  setBadge("Bản nháp của bạn");
                  setDraftFeedback(null);
                }}
                className="mt-2 w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-sm leading-6 text-ink focus:border-accent focus:outline-none"
              />
            </div>
          )}

          {draftFeedback && (
            <div
              role="status"
              className={`mt-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
                draftFeedback.kind === "success"
                  ? "border-[#bbdecb] bg-[#e9f5ed] font-semibold text-success"
                  : "border-gold-line bg-[#fffaf0] text-ink"
              }`}
            >
              {draftFeedback.kind === "success" && <CheckCircle2 size={18} className="mt-0.5 shrink-0" />}
              <span>{draftFeedback.text}</span>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!hasDraft || !draft.trim() || applied}
              onClick={handleApply}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {applied ? "Đã chọn" : "Dùng bản này"}
            </button>
            <button
              type="button"
              disabled={!hasDraft}
              onClick={handleDiscard}
              className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              Bỏ bản nháp
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
