import type { Metadata } from "next";
import { AuthProvider } from "@/context/AuthContext";
import { Header } from "@/components/navigation/Header";
import { AiAssistantLauncher } from "@/components/ai/AiAssistantLauncher";
import "./globals.css";

export const metadata: Metadata = {
  title: "TutorBridge · Sàn gia sư & học tập kết nối",
  description: "Nền tảng kết nối gia sư và người học uy tín với quy trình xét duyệt chất lượng.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-paper text-ink">
        <AuthProvider>
          <Header />
          <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6">
            {children}
          </main>
          <AiAssistantLauncher />
          <footer className="py-6 border-t border-gold-line text-center text-xs text-muted">
            © 2026 TutorBridge · Nền tảng kết nối gia sư uy tín.
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
