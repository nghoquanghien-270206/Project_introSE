"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, HelpCircle } from "lucide-react";
import { TuitionRequestForm } from "@/components/tuition-request/TuitionRequestForm";

export default function NewTuitionRequestPage() {
  return (
    <div className="min-h-screen bg-paper py-8 px-4 sm:px-6">
      <div className="max-w-[1200px] mx-auto space-y-6">
        {/* Back navigation & Breadcrumbs */}
        <div className="flex items-center justify-between">
          <Link
            href="/tutors"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Tìm gia sư</span>
          </Link>

          <div className="text-xs text-muted flex items-center gap-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-ink">Bảo chứng an tâm 30 ngày</span>
          </div>
        </div>

        {/* Embedded Form Component */}
        <TuitionRequestForm />
      </div>
    </div>
  );
}
