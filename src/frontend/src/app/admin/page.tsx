"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { AdminDisputeQueue } from "@/components/admin/disputes/AdminDisputeQueue";

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <AdminDisputeQueue />
      </PrivateArea>
    </Suspense>
  );
}
