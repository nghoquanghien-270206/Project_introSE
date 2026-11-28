"use client";
import Link from "next/link";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Tutor, levels, levelName, money } from "@/lib/tuition";
import { State, useResource } from "./shared";
function Search() {
  const query = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const search = query.toString();
  const resource = useResource<{
    items: Tutor[];
    total: number;
    page: number;
    limit: number;
  }>(`/api/tutor-search?${search}`);
  const move = (page: number) => {
    const p = new URLSearchParams(search);
    p.set("page", String(page));
    router.push(`${path}?${p}`);
  };
  return (
    <section className="py-8 space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Tìm gia sư</h1>
      <form
        key={search}
        className="tuition-filters grid sm:grid-cols-2 lg:grid-cols-4 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const p = new URLSearchParams();
          for (const [k, v] of data.entries())
            if (String(v).trim()) p.set(k, String(v).trim());
          p.set("page", "1");
          router.push(`/tutors?${p}`);
        }}
      >
        {[
          ["q", "Tên gia sư"],
          ["subject", "Môn học"],
          ["district", "Quận/khu vực"],
          ["university", "Trường / Cơ sở đào tạo"],
          ["min_price", "Học phí giờ từ (₫)"],
          ["max_price", "Học phí giờ đến (₫)"],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              name={k}
              defaultValue={query.get(k) || ""}
              type={k.endsWith("price") ? "number" : "text"}
              min={0}
            />
          </label>
        ))}
        <label>
          Cấp lớp
          <select name="grade" defaultValue={query.get("grade") || ""}>
            <option value="">Tất cả cấp lớp</option>
            {levels.map((l) => (
              <option key={l} value={l}>
                {levelName(l)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sắp xếp
          <select name="sort" defaultValue={query.get("sort") || "name"}>
            <option value="name">Tên gia sư</option>
            <option value="price_asc">Học phí tăng dần</option>
            <option value="price_desc">Học phí giảm dần</option>
          </select>
        </label>
        <button className="shared-button">Tìm kiếm</button>
        <Link className="shared-button secondary" href="/tutors">
          Xóa bộ lọc
        </Link>
      </form>
      {[...query.entries()].filter(([k]) => !["page", "sort"].includes(k))
        .length > 0 && (
        <div className="flex flex-wrap gap-3" aria-label="Bộ lọc đang áp dụng">
          {[...query.entries()]
            .filter(([k]) => !["page", "sort"].includes(k))
            .map(([k, v]) => (
              <button
                key={k}
                className="shared-button secondary"
                onClick={() => {
                  const p = new URLSearchParams(search);
                  p.delete(k);
                  p.set("page", "1");
                  router.push(`/tutors?${p}`);
                }}
              >
                {k === "grade" ? levelName(v) : v} · Xóa
              </button>
            ))}
        </div>
      )}
      <State
        loading={resource.loading}
        error={resource.error}
        emptyTitle="Không tìm thấy gia sư phù hợp."
        emptyAction={
          <Link href="/tutors" className="shared-button secondary">
            Xóa bộ lọc để tìm lại
          </Link>
        }
        empty={resource.data?.total === 0}
        retry={resource.reload}
      />
      {resource.data && (
        <>
          <p>{resource.data.total} gia sư phù hợp · giá theo giờ</p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {resource.data.items.map((t) => (
              <article
                key={t.id}
                className="border border-t-4 border-t-[var(--accent)] p-5 rounded-[var(--radius-card)] space-y-3"
              >
                <div className="w-16 h-16 overflow-hidden rounded-[var(--radius-pill)]">
                  <AvatarImage
                    src={t.avatar_url}
                    alt=""
                    fallback={t.display_name.slice(0, 2)}
                  />
                </div>
                <h2 className="text-xl font-bold">{t.display_name}</h2>
                <p>Hồ sơ đã xác minh</p>
                <p>{t.university}</p>
                <p>{t.subjects.join(", ")}</p>
                <p>{t.grade_levels.map(levelName).join(", ")}</p>
                <p>{money(t.hourly_rate)}/giờ</p>
                <p>
                  {t.rating === null
                    ? "Chưa có dữ liệu đánh giá"
                    : `${t.rating} · ${t.review_count} đánh giá`}
                </p>
                <Link
                  className="shared-button secondary"
                  href={`/tutors/${t.profile_id}?return=${encodeURIComponent("/tutors" + (search ? "?" + search : ""))}`}
                >
                  Xem hồ sơ
                </Link>
              </article>
            ))}
          </div>
          <div className="flex items-center flex-wrap gap-3">
            <button
              className="shared-button secondary"
              disabled={resource.data.page <= 1}
              onClick={() => move(resource.data!.page - 1)}
            >
              Trang trước
            </button>
            <span>Trang {resource.data.page}</span>
            <button
              className="shared-button secondary"
              disabled={
                resource.data.page * resource.data.limit >= resource.data.total
              }
              onClick={() => move(resource.data!.page + 1)}
            >
              Trang sau
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function TutorSearch() {
  return (
    <Suspense fallback={<p>Đang tải bộ lọc…</p>}>
      <Search />
    </Suspense>
  );
}
function Details({ id }: { id: string }) {
  const query = useSearchParams();
  const back = query.get("return") || "/tutors";
  const safe =
    (back.startsWith("/tutors") && !back.startsWith("//")) ||
    /^\/requests\/[a-f0-9-]+$/i.test(back)
      ? back
      : "/tutors";
  const resource = useResource<Tutor>(`/api/tutor-search/profiles/${id}`);
  const t = resource.data;
  return (
    <section className="py-8 max-w-[900px] mx-auto space-y-5">
      <Link className="underline" href={safe}>
        Quay lại danh sách
      </Link>
      <State
        loading={resource.loading}
        error={resource.error}
        empty={false}
        retry={resource.reload}
      />
      {t && (
        <>
          <div className="w-24 h-24 overflow-hidden rounded-[var(--radius-pill)]">
            <AvatarImage
              src={t.avatar_url}
              alt=""
              fallback={t.display_name.slice(0, 2)}
            />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">{t.display_name}</h1>
          <p>Hồ sơ đã xác minh · {t.university}</p>
          <p>
            {t.applicant_group === "professional"
              ? "Gia sư chuyên nghiệp"
              : "Gia sư sinh viên"}
          </p>
          <p>{t.academic_details}</p>
          {t.verified_at && (
            <p>
              Ngày xác minh:{" "}
              {new Date(t.verified_at).toLocaleDateString("vi-VN")}
            </p>
          )}
          <p>{money(t.hourly_rate)}/giờ</p>
          <p>Môn dạy: {t.subjects.join(", ")}</p>
          <p>Cấp lớp: {t.grade_levels.map(levelName).join(", ")}</p>
          <p>
            Khu vực: {t.districts.join(", ") || "Không có khu vực trực tiếp"}
          </p>
          <p>
            Hình thức:{" "}
            {t.teaching_formats
              .map((f) => (f === "online" ? "Trực tuyến" : "Trực tiếp"))
              .join(", ")}
          </p>
          {[
            ["Giới thiệu", t.bio],
            ["Phương pháp giảng dạy", t.teaching_methods],
            ["Thế mạnh", t.strengths],
            ["Kinh nghiệm", t.experience_summary],
            ["Nơi công tác", t.experience_workplace],
            ["Thời gian kinh nghiệm", t.experience_period],
          ].map(([label, value]) => (
            <section key={label}>
              <h2 className="text-xl font-bold">{label}</h2>
              <p className="whitespace-pre-wrap">
                {value || "Không cung cấp thêm"}
              </p>
            </section>
          ))}
          <section>
            <h2 className="text-xl font-bold">Đánh giá đã xác thực</h2>
            <p>Chưa có dữ liệu đánh giá để hiển thị.</p>
          </section>
          <Link className="shared-button" href="/requests/new">
            Tạo yêu cầu học
          </Link>
          <p>Tạo yêu cầu chưa gửi đơn, đặt lịch hoặc thanh toán.</p>
        </>
      )}
    </section>
  );
}
export function TutorDetails({ id }: { id: string }) {
  return (
    <Suspense fallback={<p>Đang tải…</p>}>
      <Details id={id} />
    </Suspense>
  );
}
