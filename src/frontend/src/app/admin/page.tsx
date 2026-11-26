"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        {/* Nội dung phân hệ Admin để trống, chờ đồng đội tích hợp */}
        <main className="min-h-[calc(100vh-64px)] w-full bg-white" />
      </PrivateArea>
    </Suspense>
  );
}
