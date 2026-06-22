import type { Metadata } from "next";
import { ClientLayout } from "@/components/ClientLayout";
import "./globals.css";

export const metadata: Metadata = {
  title: "INDUSMIND AI – Unified Industrial Knowledge & Operations Brain",
  description: "Production-grade AI-powered industrial intelligence platform for universal document parsing, compliance auditing, RAG assistance, and NetworkX knowledge graphs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full scroll-smooth antialiased">
      <body className="h-full bg-[#090d16] text-[#f1f5f9]">
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
