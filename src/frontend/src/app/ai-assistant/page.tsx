"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Send, SlidersHorizontal, Sparkles, User } from "lucide-react";

interface ChatMessage {
  id: string;
  sender: "assistant" | "user";
  text: string;
}

interface TutorCard {
  id: string;
  name: string;
  subject: string;
  area: string;
  price_display: string;
  description: string;
  profile_href: string;
}

const SUGGESTED_PROMPTS = [
  {
    label: "Toán lớp 9, Quận 5",
    prompt: "Tìm gia sư Toán lớp 9 ở Quận 5, học trực tiếp buổi tối",
  },
  {
    label: "Tiếng Anh lớp 6, trực tuyến",
    prompt: "Tìm gia sư tiếng Anh lớp 6 dạy trực tuyến",
  },
  {
    label: "Vật lý lớp 12, Quận 1",
    prompt: "Tìm gia sư Vật lý lớp 12 ở Quận 1 ôn thi đại học",
  },
];

const LOCAL_VERIFIED_TUTORS: (TutorCard & { keywords: string[] })[] = [
  {
    id: "tutor-khoi",
    name: "Nguyễn Minh Khôi",
    subject: "Toán lớp 6–9",
    area: "Quận 5 · Học trực tiếp",
    price_display: "180.000 ₫/giờ",
    description: "Có kinh nghiệm củng cố kiến thức nền và luyện giải bài tập theo từng chủ đề.",
    profile_href: "/?view=tutors#market",
    keywords: ["toán", "toan", "quận 5", "quan 5", "lớp 9", "lop 9", "trực tiếp"],
  },
  {
    id: "tutor-ha",
    name: "Trần Ngọc Hà",
    subject: "Toán lớp 8–10",
    area: "Quận 5 · Học trực tiếp",
    price_display: "200.000 ₫/giờ",
    description: "Ưu tiên giải thích rõ từng bước và theo dõi tiến bộ sau mỗi buổi học.",
    profile_href: "/?view=tutors#market",
    keywords: ["toán", "toan", "quận 5", "quan 5", "lớp 9", "lop 9", "lớp 8", "lớp 10"],
  },
  {
    id: "tutor-bao",
    name: "Lê Gia Bảo",
    subject: "Tiếng Anh lớp 6–9",
    area: "Học trực tuyến",
    price_display: "170.000 ₫/giờ",
    description: "Luyện giao tiếp và củng cố ngữ pháp qua bài tập phù hợp từng học sinh.",
    profile_href: "/?view=tutors#market",
    keywords: ["tiếng anh", "tieng anh", "anh văn", "trực tuyến", "online", "lớp 6", "lop 6"],
  },
  {
    id: "tutor-linh",
    name: "Phạm Thùy Linh",
    subject: "Vật lý lớp 10–12",
    area: "Quận 1 · Học trực tiếp hoặc trực tuyến",
    price_display: "220.000 ₫/giờ",
    description: "Chuyên ôn thi THPT Quốc gia, bám sát chuyên đề và kỹ năng giải nhanh.",
    profile_href: "/?view=tutors#market",
    keywords: ["vật lý", "vat ly", "lý", "lớp 12", "lop 12", "quận 1", "đại học"],
  },
];

function matchLocalFallback(query: string): {
  reply: string;
  criteria: string[];
  tutors: TutorCard[];
} {
  const lower = query.toLowerCase();
  const criteria: string[] = [];

  if (lower.includes("toán") || lower.includes("toan")) criteria.push("Toán");
  if (lower.includes("tiếng anh") || lower.includes("tieng anh") || lower.includes("anh văn")) {
    criteria.push("Tiếng Anh");
  }
  if (lower.includes("vật lý") || lower.includes("vat ly")) criteria.push("Vật lý");

  const gradeMatch = lower.match(/lớp\s*(\d{1,2})/);
  if (gradeMatch) criteria.push(`Lớp ${gradeMatch[1]}`);

  const districtMatch = lower.match(/quận\s*(\d{1,2}|tân bình|bình thạnh|gò vấp|thủ đức)/);
  if (districtMatch) criteria.push(`Quận ${districtMatch[1]}`);

  if (lower.includes("trực tuyến") || lower.includes("online")) {
    criteria.push("Học trực tuyến");
  } else if (lower.includes("trực tiếp") || lower.includes("tại nhà")) {
    criteria.push("Học trực tiếp");
  }
  if (lower.includes("tối")) criteria.push("Buổi tối");

  if (lower.includes("không có") || lower.includes("khong co")) {
    return {
      reply: "Chưa có gia sư phù hợp với các điều kiện này. Bạn có thể sửa yêu cầu hoặc dùng bộ lọc.",
      criteria: criteria.length ? criteria : ["Yêu cầu tìm kiếm"],
      tutors: [],
    };
  }

  if (criteria.length === 0) {
    return {
      reply: "Bạn cho mình biết thêm môn học và khối lớp (ví dụ: Toán lớp 9, Tiếng Anh lớp 6) để tìm chính xác hơn nhé.",
      criteria: ["Cần làm rõ yêu cầu"],
      tutors: [],
    };
  }

  const matched = LOCAL_VERIFIED_TUTORS.filter((t) =>
    t.keywords.some((kw) => lower.includes(kw))
  ).map(({ keywords: _kw, ...rest }) => rest);

  return {
    reply: matched.length
      ? `Mình tìm thấy ${matched.length} gia sư phù hợp. Bạn có thể xem hồ sơ hoặc điều chỉnh thêm yêu cầu.`
      : "Chưa có gia sư phù hợp với đầy đủ điều kiện này. Bạn có thể điều chỉnh lại yêu cầu hoặc dùng bộ lọc.",
    criteria,
    tutors: matched,
  };
}

export default function AiAssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Chào bạn! Bạn đang tìm gia sư cho môn học, khối lớp và khu vực nào?",
    },
  ]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [criteria, setCriteria] = useState<string[]>([]);
  const [tutors, setTutors] = useState<TutorCard[]>([]);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const requestCounter = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = input.trim();

    if (query.length < 8) {
      setError("Hãy mô tả ít nhất 8 ký tự để trợ lý hiểu rõ nhu cầu tìm gia sư của bạn.");
      inputRef.current?.focus();
      return;
    }

    if (/\b0\d{8,10}\b/.test(query)) {
      setError("Vui lòng không nhập số điện thoại hoặc thông tin liên hệ cá nhân vào khung chat.");
      inputRef.current?.focus();
      return;
    }

    setError(null);
    const currentId = ++requestCounter.current;
    setLoading(true);
    setStatusNote("Đang tìm gia sư phù hợp…");
    setMessages((prev) => [
      ...prev,
      { id: `user-${currentId}`, sender: "user", text: query },
    ]);
    setInput("");

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
      const res = await fetch(`${apiBase}/api/ai/tutor-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query }),
      });

      if (currentId !== requestCounter.current) return;

      if (!res.ok) {
        throw new Error("API unavailable");
      }

      const data = await res.json();
      setHasSearched(true);
      setCriteria(data.criteria || []);
      setTutors(data.tutors || []);
      setMessages((prev) => [
        ...prev,
        { id: `bot-${currentId}`, sender: "assistant", text: data.reply },
      ]);
      setStatusNote(
        data.tutors?.length
          ? "Đã cập nhật danh sách gia sư phù hợp."
          : "Chưa có kết quả phù hợp với điều kiện vừa nhập."
      );
    } catch {
      // Fallback sang dữ liệu đối chiếu nội bộ nếu backend API chưa được bật khi xem trước UI
      await new Promise((resolve) => setTimeout(resolve, 350));
      if (currentId !== requestCounter.current) return;

      const result = matchLocalFallback(query);
      setHasSearched(true);
      setCriteria(result.criteria);
      setTutors(result.tutors);
      setMessages((prev) => [
        ...prev,
        { id: `bot-${currentId}`, sender: "assistant", text: result.reply },
      ]);
      setStatusNote(
        result.tutors.length
          ? "Đã cập nhật danh sách gia sư phù hợp."
          : "Chưa có kết quả phù hợp."
      );
    } finally {
      if (currentId === requestCounter.current) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="pb-16 pt-8 md:pt-12">
      <div className="mb-4 text-sm text-muted">
        <Link href="/" className="font-bold text-accent hover:underline">
          Trang chủ
        </Link>{" "}
        / Trợ lý tìm gia sư
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-gold-line bg-warm p-6 shadow-sm md:p-8">
        <div
          className="absolute -right-12 -top-14 h-48 w-48 rounded-full border border-gold-line opacity-60"
          aria-hidden="true"
        />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-accent">
            <Sparkles size={16} /> Tìm gia sư dễ hơn
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
            Hỏi trợ lý tìm gia sư
          </h1>
          <p className="mt-2 leading-7 text-muted">
            Cho biết môn học, lớp, khu vực và thời gian bạn muốn học. Bạn có thể xem lại điều kiện tìm kiếm và chọn hồ sơ phù hợp.
          </p>
        </div>
      </section>

      {/* Bố cục 2 cột: Trò chuyện & Kết quả gia sư */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Cột trái: Khung trò chuyện */}
        <section
          aria-labelledby="chat-heading"
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-sm"
        >
          <h2 id="chat-heading" className="text-lg font-extrabold text-ink">
            Trò chuyện
          </h2>

          <div
            role="log"
            aria-live="polite"
            className="flex min-h-[260px] max-h-[380px] flex-col gap-3 overflow-y-auto pr-1"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`max-w-[90%] rounded-2xl border px-4 py-3 text-sm leading-6 ${
                  msg.sender === "user"
                    ? "ml-auto border-gold-line bg-warm text-ink"
                    : "border-line bg-soft text-ink"
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-muted">
                  {msg.sender === "user" ? (
                    <>
                      <User size={13} /> Bạn
                    </>
                  ) : (
                    <>
                      <Bot size={14} className="text-accent" /> Trợ lý TutorBridge
                    </>
                  )}
                </div>
                <p>{msg.text}</p>
              </div>
            ))}
          </div>

          {/* Gợi ý nhanh */}
          <div>
            <p className="mb-2 text-xs font-bold text-muted">Bạn có thể thử:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setInput(item.prompt);
                    setError(null);
                    inputRef.current?.focus();
                  }}
                  className="rounded-xl border border-line bg-white px-3 py-1.5 text-left text-xs font-bold text-ink transition-colors hover:border-accent hover:bg-warm"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Form nhập yêu cầu */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3 border-t border-line pt-4">
            <div>
              <label htmlFor="ai-message" className="block text-sm font-bold text-ink">
                Bạn muốn tìm gia sư như thế nào?
              </label>
              <textarea
                ref={inputRef}
                id="ai-message"
                maxLength={500}
                rows={3}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ví dụ: Gia sư Toán lớp 9 ở Quận 5, học buổi tối"
                className="mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              />
              <p className="mt-1 text-xs text-muted">
                Không nhập số điện thoại hoặc thông tin riêng tư.
              </p>
              {error && (
                <p role="alert" className="mt-1.5 text-xs font-bold text-red-600">
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                <Send size={15} />
                {loading ? "Đang tìm…" : "Tìm gia sư"}
              </button>
              <Link
                href="/?view=tutors#market"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-soft"
              >
                <SlidersHorizontal size={15} /> Dùng bộ lọc
              </Link>
            </div>

            {statusNote && (
              <p role="status" aria-live="polite" className="text-xs font-medium text-muted">
                {statusNote}
              </p>
            )}
          </form>
        </section>

        {/* Cột phải: Gia sư phù hợp */}
        <section
          aria-labelledby="results-heading"
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="results-heading" className="text-lg font-extrabold text-ink">
              Gia sư phù hợp
            </h2>
            <span className="rounded-full border border-line bg-soft px-3 py-1 text-xs font-bold text-ink">
              {!hasSearched
                ? "Chưa tìm kiếm"
                : tutors.length > 0
                ? `${tutors.length} gia sư`
                : "0 gia sư"}
            </span>
          </div>

          {!hasSearched ? (
            <p className="rounded-xl border border-dashed border-line bg-soft p-5 text-sm leading-6 text-muted">
              Sau khi bạn mô tả nhu cầu ở khung trò chuyện bên cạnh, các tiêu chí nhận diện và hồ sơ gia sư phù hợp sẽ hiển thị tại đây.
            </p>
          ) : (
            <div className="space-y-5">
              {/* Điều kiện đã hiểu */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Điều kiện đang tìm
                </h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {criteria.map((c) => (
                    <li
                      key={c}
                      className="rounded-full border border-gold-line bg-warm px-3 py-1 text-xs font-bold text-ink"
                    >
                      {c}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Danh sách thẻ gia sư */}
              {tutors.length > 0 ? (
                <div className="space-y-3">
                  {tutors.map((tutor) => (
                    <article
                      key={tutor.id}
                      className="rounded-2xl border border-line bg-white p-4 transition-colors hover:border-gold-line"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-base font-extrabold text-ink">{tutor.name}</h4>
                          <p className="text-xs font-semibold text-muted">
                            {tutor.subject} · {tutor.area}
                          </p>
                        </div>
                        <span className="text-sm font-extrabold text-accent">
                          {tutor.price_display}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-muted">{tutor.description}</p>
                      <div className="mt-3">
                        <Link
                          href={tutor.profile_href}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-soft px-3.5 py-2 text-xs font-bold text-ink hover:bg-warm"
                        >
                          Xem hồ sơ <ArrowRight size={14} />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-gold-line bg-[#fffaf0] p-4 text-sm leading-6 text-muted">
                  Chưa tìm thấy gia sư khớp hoàn toàn với yêu cầu này. Bạn có thể thử mô tả rộng hơn hoặc chuyển sang{" "}
                  <Link href="/?view=tutors#market" className="font-bold text-accent hover:underline">
                    bộ lọc tìm kiếm
                  </Link>
                  .
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
