import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { Header } from "@/components/navigation/Header";
import { TutorSearchAssistantWidget } from "@/components/ai/TutorSearchAssistantWidget";
import { ToastProvider } from "@/components/ui/ToastHost";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-inter",
});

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
    <html lang="vi" className={inter.variable}>
      <body className="min-h-screen flex flex-col bg-paper font-sans text-ink antialiased">
        <a className="skip" href="#main">
          Chuyển đến nội dung chính
        </a>
        <AuthProvider>
          <ToastProvider>
            <Header />
            <main id="main" tabIndex={-1} className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 focus:outline-none">
              {children}
            </main>
            <footer className="py-6 border-t border-gold-line text-center text-sm text-muted">
              © 2026 TutorBridge · Nền tảng kết nối gia sư uy tín.
            </footer>
            <TutorSearchAssistantWidget />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
