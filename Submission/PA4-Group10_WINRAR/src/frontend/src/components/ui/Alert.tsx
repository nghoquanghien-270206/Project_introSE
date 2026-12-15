import React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface AlertProps {
  type?: "error" | "success" | "info";
  children: React.ReactNode;
  className?: string;
}

export function Alert({ type = "info", children, className }: AlertProps) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg p-3 text-sm border flex items-start gap-2.5 transition-all mb-4",
        type === "error" && "bg-[#fff0ef] text-[#8a242b] border-[#edc6c2]",
        type === "success" && "bg-[#e9f5ed] text-[#21573f] border-[#bbdecb]",
        type === "info" && "bg-[#edf0f8] text-[#1d2943] border-[#d7e1f1]",
        className
      )}
    >
      {type === "error" && <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
      {type === "success" && <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />}
      {type === "info" && <Info className="w-4 h-4 mt-0.5 shrink-0" />}
      <div className="flex-1">{children}</div>
    </div>
  );
}
