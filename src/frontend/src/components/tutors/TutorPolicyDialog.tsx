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
            Ứng viên cung cấp họ và tên theo CCCD (tách riêng với tên hiển thị tài khoản), số điện
            thoại, email liên hệ, đơn vị đang học hoặc công tác và thông tin chuyên môn. Giới tính
            là thông tin tùy chọn và luôn giữ riêng tư để đối chiếu xét duyệt.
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
              chỉ <em>hoặc</em> Giấy xác nhận công tác. Nếu có kê khai kinh nghiệm giảng dạy thì
              cần bổ sung nơi dạy, thời gian dạy và tệp xác nhận kinh nghiệm.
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
            Sau khi được xác minh, thay đổi về học phí mong muốn, hình thức dạy và khu vực dạy có
            hiệu lực ngay. Thay đổi nhóm ứng viên, môn dạy, khối lớp, kinh nghiệm, giới thiệu,
            phương pháp và điểm mạnh được lưu thành một bản cập nhật chờ duyệt; hồ sơ công khai đã
            duyệt vẫn giữ nguyên hiệu lực trong thời gian chờ xét duyệt.
          </p>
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
