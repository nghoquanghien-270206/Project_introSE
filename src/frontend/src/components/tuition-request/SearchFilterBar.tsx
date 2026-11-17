"use client";

import React from "react";
import { Search, Filter, RotateCcw, MapPin, BookOpen, DollarSign, Laptop } from "lucide-react";

export interface FilterState {
  keyword: string;
  subject: string;
  district: string;
  priceRange: string;
  learningMode: string;
}

export const SUBJECT_OPTIONS = [
  "Tất cả môn học",
  "Toán học",
  "Tiếng Anh",
  "Ngữ văn",
  "Vật lý",
  "Hóa học",
  "Sinh học",
  "Tin học / Lập trình",
  "Luyện thi IELTS",
  "Luyện thi ĐH",
  "Tiếng Nhật",
  "Tiếng Hàn",
];

export const DISTRICT_OPTIONS = [
  "Tất cả khu vực",
  "Quận 1",
  "Quận 3",
  "Quận 5",
  "Quận 7",
  "Quận 10",
  "Quận Bình Thạnh",
  "Quận Tân Bình",
  "Quận Gò Vấp",
  "Quận Phú Nhuận",
  "TP. Thủ Đức",
  "Học Trực tuyến (Toàn quốc)",
];

export const PRICE_RANGE_OPTIONS = [
  { id: "all", label: "Tất cả mức giá" },
  { id: "under_150", label: "Dưới 150.000 ₫/buổi" },
  { id: "150_250", label: "150.000 – 250.000 ₫/buổi" },
  { id: "above_250", label: "Trên 250.000 ₫/buổi" },
];

export const MODE_OPTIONS = [
  { id: "all", label: "Tất cả hình thức" },
  { id: "offline", label: "Gia sư tại nhà" },
  { id: "online", label: "Học trực tuyến" },
];

interface SearchFilterBarProps {
  filters: FilterState;
  onChange: (newFilters: FilterState) => void;
  onReset: () => void;
  totalResults?: number;
}

export function SearchFilterBar({
  filters,
  onChange,
  onReset,
  totalResults,
}: SearchFilterBarProps) {
  const isFiltered =
    filters.keyword.trim() !== "" ||
    filters.subject !== "Tất cả môn học" ||
    filters.district !== "Tất cả khu vực" ||
    filters.priceRange !== "all" ||
    filters.learningMode !== "all";

  const handleChange = (field: keyof FilterState, value: string) => {
    onChange({
      ...filters,
      [field]: value,
    });
  };

  return (
    <div className="bg-white border border-gold-line rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Top search input */}
      <div className="relative">
        <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="text"
          value={filters.keyword}
          onChange={(e) => handleChange("keyword", e.target.value)}
          placeholder="Tìm theo tên gia sư, trường đại học, chuyên ngành hoặc từ khóa..."
          className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink placeholder:text-muted/60 text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all"
        />
        {filters.keyword && (
          <button
            type="button"
            onClick={() => handleChange("keyword", "")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-ink bg-gray-100 rounded-full px-2 py-0.5"
          >
            Xóa
          </button>
        )}
      </div>

      {/* Multi-filter row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Subject filter */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-muted flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-accent" />
            Môn học
          </label>
          <select
            value={filters.subject}
            onChange={(e) => handleChange("subject", e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
          >
            {SUBJECT_OPTIONS.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>

        {/* District filter */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-muted flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-accent" />
            Khu vực / Quận
          </label>
          <select
            value={filters.district}
            onChange={(e) => handleChange("district", e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
          >
            {DISTRICT_OPTIONS.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>

        {/* Price range filter */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-muted flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-accent" />
            Khoảng học phí
          </label>
          <select
            value={filters.priceRange}
            onChange={(e) => handleChange("priceRange", e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
          >
            {PRICE_RANGE_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* Mode filter */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Laptop className="w-3.5 h-3.5 text-accent" />
            Hình thức dạy
          </label>
          <select
            value={filters.learningMode}
            onChange={(e) => handleChange("learningMode", e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
          >
            {MODE_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Filter status & Reset button */}
      <div className="flex flex-wrap items-center justify-between pt-2 border-t border-gold-line/40 text-xs">
        <div className="text-muted">
          {typeof totalResults === "number" ? (
            <span>
              Tìm thấy <strong className="text-ink">{totalResults}</strong> gia sư phù hợp
            </span>
          ) : (
            <span>Lọc gia sư theo tiêu chí</span>
          )}
        </div>

        {isFiltered && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-accent hover:text-accent-hover font-semibold hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại bộ lọc
          </button>
        )}
      </div>
    </div>
  );
}
