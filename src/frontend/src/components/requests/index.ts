/**
 * Barrel export for Requests & Search UI Components (Phân hệ 3 - Ức Nguyễn Anh Võ)
 * Aligns with MODULAR_ARCHITECTURE.md conventions
 */
export { RequestCard } from "./RequestCard";
export type { TuitionRequestItem } from "./RequestCard";

export { SearchFilterBar as SearchFilter, SearchFilterBar } from "./SearchFilterBar";
export type { FilterState } from "./SearchFilterBar";

export { TuitionRequestForm as FormRequest, TuitionRequestForm } from "./TuitionRequestForm";

export { WeeklyAvailabilityGrid } from "./WeeklyAvailabilityGrid";
export type { AvailabilityMatrix } from "./WeeklyAvailabilityGrid";

export { TutorCardGrid } from "./TutorCardGrid";
export type { TutorProfileItem } from "./TutorCardGrid";

export { TutorDetailModal } from "./TutorDetailModal";
export { TrialBookingModal } from "./TrialBookingModal";
