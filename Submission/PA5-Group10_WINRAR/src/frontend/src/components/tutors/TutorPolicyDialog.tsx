"use client";

import React from "react";
import { Dialog } from "@/components/ui/Dialog";
import "./tutor-motion.css";

export function TutorPolicyDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <Dialog title="Quy định nộp hồ sơ gia sư của hệ thống" onClose={onClose} wide>
      <div className="space-y-5 text-[16px] leading-6 text-[var(--ink)]">
        <section className="space-y-2">
          <h3 className="text-[20px] font-bold">1. Thông tin và nhóm ứng viên</h3>
          <p className="text-[14px] text-[var(--muted)]">
            Ứng viên cung cấp họ và tên theo CCCD (tách riêng với tên hiển thị và ảnh đại diện
            tài khoản), số điện thoại, email liên hệ, đơn vị đang học hoặc công tác và thông tin
            chuyên môn. Giới tính là thông tin tùy chọn khi đăng ký ban đầu; giá trị giới tính trên
            đơn đăng ký ban đầu chỉ hiển thị công khai sau khi được Quản trị viên phê duyệt, còn các
            đề xuất đang chờ duyệt hoặc bị từ chối luôn được giữ riêng tư và không tự động ghi đè
            hồ sơ tài khoản (sau khi xác minh, gia sư có thể tự cập nhật mục này tại Mục 4).
          </p>
          <ul className="list-disc pl-5 text-[14px] space-y-1 text-[var(--muted)]">
            <li>
              <strong>Học sinh / sinh viên:</strong> cung cấp trường đang theo học và thông tin học
              tập liên quan.
            </li>
            <li>
              <strong>Giáo viên / người đi làm / ứng viên khác:</strong> cung cấp đơn vị hoạt động
              và thông tin chuyên môn liên quan.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-[20px] font-bold">2. Giấy tờ bắt buộc theo nhóm</h3>
          <ul className="list-disc pl-5 text-[14px] space-y-1.5 text-[var(--muted)]">
            <li>
              <strong>Mọi ứng viên:</strong> bắt buộc tải riêng <strong>CCCD mặt trước</strong> và{" "}
              <strong>CCCD mặt sau</strong> rõ nét, đầy đủ thông tin.
            </li>
            <li>
              <strong>Nhóm học sinh / sinh viên:</strong> cần có (Thẻ học sinh/sinh viên{" "}
              <em>hoặc</em> Giấy xác nhận đang theo học) <strong>VÀ</strong> (Bảng điểm{" "}
              <em>hoặc</em> Tài liệu học tập liên quan).
            </li>
            <li>
              <strong>Nhóm giáo viên / người đi làm / ứng viên khác:</strong> cần có Bằng cấp, chứng
              chỉ <em>hoặc</em> Giấy xác nhận công tác. Khi đăng ký ban đầu, nếu có kê khai kinh nghiệm
              giảng dạy thì cần bổ sung nơi dạy, thời gian dạy và tệp xác nhận kinh nghiệm (sau khi
              xác minh, bạn có thể tự thêm hoặc cập nhật nhiều mốc kinh nghiệm theo Mục 4).
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-[20px] font-bold">3. Quy cách tệp &amp; bảo mật</h3>
          <ul className="list-disc pl-5 text-[14px] space-y-1 text-[var(--muted)]">
            <li>
              Chấp nhận định dạng <strong>PDF, PNG, JPG/JPEG</strong>; mỗi tệp tối đa{" "}
              <strong>10 MB</strong>.
            </li>
            <li>
              Có thể tải nhiều tệp trong cùng một mục. Hủy chọn hoặc tải tệp lỗi không làm mất tệp
              hợp lệ trước đó.
            </li>
            <li>
              CCCD và toàn bộ minh chứng được lưu trữ riêng tư, chỉ chủ hồ sơ và Quản trị viên
              được phân quyền mới có thể xem để xét duyệt.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-[20px] font-bold">4. Quy trình cập nhật sau khi xác minh</h3>
          <p className="text-[14px] text-[var(--muted)]">
            Sau khi được xác minh, các thông tin giảng dạy (chế độ hiển thị, hình thức, khu vực dạy,
            giới tính tùy chọn, môn dạy, khối lớp, các mốc kinh nghiệm giảng dạy, giới thiệu, phương
            pháp và điểm mạnh) được áp dụng trực tiếp ngay khi lưu hợp lệ. Các thay đổi về ảnh thẻ
            đại diện 3×4, họ tên theo CCCD, nhóm ứng viên, trường/đơn vị đào tạo, chi tiết học vấn và
            giấy tờ xác minh được gửi thành một bản cập nhật chờ Quản trị viên xét duyệt mà không
            làm gián đoạn hồ sơ công khai hiện tại.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="text-[20px] font-bold">5. Thông báo email &amp; tạm ngưng hồ sơ</h3>
          <ul className="list-disc pl-5 text-[14px] space-y-1 text-[var(--muted)]">
            <li>
              Hệ thống gửi thông báo tự động qua <strong>email tài khoản đã xác thực</strong> khi
              hồ sơ được duyệt, bị từ chối, tạm ngưng hoặc gỡ tạm ngưng; email không bao giờ đính
              kèm ảnh CCCD hay tệp minh chứng riêng tư.
            </li>
            <li>
              Nếu hồ sơ gia sư bị tạm ngưng do vi phạm quy định, quyền sử dụng công cụ gia sư và
              hiển thị công khai sẽ tạm khóa cùng lý do cụ thể; bạn có thể xem trạng thái tại trang
              xác minh hoặc nộp lại hồ sơ mới theo quy định.
            </li>
          </ul>
        </section>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            className="shared-button tutor-btn-press"
            onClick={onClose}
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </Dialog>
  );
}
