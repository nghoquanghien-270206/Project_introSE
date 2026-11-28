export interface NavigationItem {
  label: string;
  href: string;
}
export function isNavigationActive(
  href: string,
  pathname: string,
  search: string,
) {
  const [path, query] = href.split("?");
  if (
    path === "/"
      ? pathname !== "/"
      : pathname !== path && !pathname.startsWith(path + "/")
  )
    return false;
  const current = new URLSearchParams(search);
  return [...new URLSearchParams(query).entries()].every(
    ([key, value]) => current.get(key) === value,
  );
}
export const areaNavigation: Record<
  "guest" | "learner" | "tutor" | "admin",
  NavigationItem[]
> = {
  guest: [
    { label: "Trang chủ", href: "/" },
    { label: "Tìm gia sư", href: "/tutors" },
    { label: "Bảng tin lớp", href: "/classes" },
  ],
  learner: [
    { label: "Tìm gia sư", href: "/tutors" },
    { label: "Yêu cầu học của tôi", href: "/requests" },
    { label: "Lịch học", href: "/bookings" },
    { label: "Tin nhắn", href: "/messages" },
  ],
  tutor: [
    { label: "Bảng tin lớp", href: "/classes" },
    { label: "Ứng tuyển của tôi", href: "/applications" },
    { label: "Lịch học", href: "/bookings" },
    { label: "Tin nhắn", href: "/messages" },
    { label: "Giao dịch", href: "/transactions" },
  ],
  admin: [
    { label: "Xác minh gia sư", href: "/admin?view=verification" },
    { label: "Giao dịch", href: "/admin?view=transactions" },
    { label: "Tranh chấp và hoàn phí", href: "/admin?view=disputes" },
  ],
};
