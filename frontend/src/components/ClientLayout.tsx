"use client";

import React from "react";
import { AuthProvider } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { usePathname } from "next/navigation";

export const ClientLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const hasSidebar = pathname !== "/";

  return (
    <AuthProvider>
      <div className="min-h-screen flex bg-[#090d16]">
        {hasSidebar && <Sidebar />}
        <main className={`flex-1 min-h-screen w-full transition-all ${hasSidebar ? "ml-64 p-8" : ""}`}>
          {children}
        </main>
      </div>
    </AuthProvider>
  );
};
