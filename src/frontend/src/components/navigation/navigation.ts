export interface NavigationItem { label: string; href: string }
export const areaNavigation: Record<"guest" | "learner" | "tutor" | "admin", NavigationItem[]> = {
  guest: [{ label:"Trang chủ", href:"/" }, { label:"Tìm gia sư", href:"/?view=tutors#market" }, { label:"Bảng tin lớp", href:"/?view=classes#market" }],
  learner: [{ label:"Tìm gia sư", href:"/?view=tutors#market" }, { label:"Yêu cầu học của tôi", href:"/requests" }, { label:"Lịch học", href:"/bookings" }, { label:"Tin nhắn", href:"/messages" }],
  tutor: [{ label:"Bảng tin lớp", href:"/?view=classes#market" }, { label:"Ứng tuyển của tôi", href:"/applications" }, { label:"Lịch dạy", href:"/tutors/schedule" }, { label:"Tin nhắn", href:"/messages" }, { label:"Giao dịch", href:"/transactions" }],
  admin: [{ label:"Xác minh gia sư", href:"/admin?view=verification" }, { label:"Giao dịch", href:"/admin?view=transactions" }, { label:"Tranh chấp và hoàn phí", href:"/admin?view=disputes" }],
};
