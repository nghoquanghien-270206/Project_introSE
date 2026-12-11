export interface NavigationItem { label: string; href: string }
export const areaNavigation: Record<"guest" | "learner" | "tutor" | "admin", NavigationItem[]> = {
  guest: [
    { label: "Trang chủ", href: "/" },
    { label: "Tìm gia sư", href: "/tutors" },
    { label: "Bảng tin lớp", href: "/classes" },
  ],
  learner: [
    { label: "Trang chủ", href: "/" },
    { label: "Tìm gia sư", href: "/tutors" },
    { label: "Bảng tin lớp", href: "/classes" },
    { label: "Yêu cầu học của tôi", href: "/requests" },
    { label: "Lịch học", href: "/bookings" },
    { label: "Tin nhắn", href: "/messages" },
  ],
  tutor: [
    { label: "Trang chủ", href: "/" },
    { label: "Ứng tuyển của tôi", href: "/applications" },
    { label: "Lịch dạy", href: "/tutors/schedule" },
    { label: "Tin nhắn", href: "/messages" },
    { label: "Giao dịch", href: "/transactions" },
  ],
  admin: [
    { label: "Xác minh gia sư", href: "/admin?view=verification" },
    { label: "Chọn gia sư cho lớp", href: "/admin?view=selections" },
    { label: "Giao dịch", href: "/admin?view=transactions" },
    { label: "Tranh chấp và hoàn phí", href: "/admin?view=disputes" },
  ],
};
