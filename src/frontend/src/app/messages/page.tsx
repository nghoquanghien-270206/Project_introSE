"use client";

import React, { Suspense } from "react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { DirectMessagingWorkspace } from "@/components/messages/DirectMessagingWorkspace";

export default function MessagesPage() {
  return (
    <PrivateArea action="xem và trao đổi tin nhắn lớp học" next="/messages">
      <Suspense
        fallback={
          <div className="py-5 text-sm text-muted">
            Đang tải hộp thư tin nhắn lớp học…
          </div>
        }
      >
        <DirectMessagingWorkspace />
      </Suspense>
    </PrivateArea>
  );
}
