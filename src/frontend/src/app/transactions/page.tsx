import React from "react";
import { TutorAccessGuard } from "@/components/transactions/TutorAccessGuard";
import { TransactionListView } from "@/components/transactions/TransactionListView";

export default function TransactionsPage() {
  return (
    <TutorAccessGuard action="xem danh sách giao dịch nhận lớp" next="/transactions">
      <TransactionListView />
    </TutorAccessGuard>
  );
}
