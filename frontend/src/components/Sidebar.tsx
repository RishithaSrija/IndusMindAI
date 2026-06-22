"use client";
 
import React from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  UploadCloud, 
  MessageSquareCode, 
  ShieldAlert, 
  Wrench, 
  BookOpenCheck, 
  Network, 
  FolderLock,
  LogOut,
  UserCheck,
  Settings,
  Cpu,
  FileText,
  ClipboardCheck,
  Search
} from "lucide-react";
 
export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
 
  if (pathname === "/" || !user) return null;
 
  const menuItems = [
    { id: "dashboard", label: "Executive Dashboard", icon: LayoutDashboard },
    { id: "upload", label: "Upload Center", icon: UploadCloud },
    { id: "copilot", label: "AI Expert Copilot", icon: MessageSquareCode },
    { id: "search", label: "Advanced Search", icon: Search },
    { id: "equipment", label: "Equipment Intel", icon: Cpu },
    { id: "document", label: "Document Intel", icon: FileText },
    { id: "compliance", label: "Compliance Center", icon: ShieldAlert },
    { id: "audit", label: "Audit Intel", icon: ClipboardCheck },
    { id: "maintenance", label: "Maintenance Intel", icon: Wrench },
    { id: "lessons", label: "Failure Lessons", icon: BookOpenCheck },
    { id: "graph", label: "Knowledge Graph", icon: Network },
    { id: "library", label: "Document Library", icon: FolderLock },
    { id: "settings", label: "System Settings", icon: Settings },
  ];
 
  const getRoleColor = (role: string) => {
    switch (role) {
      case "admin": return "text-red-400 bg-red-950/40 border-red-800/40";
      case "safety_officer": return "text-emerald-400 bg-emerald-950/40 border-emerald-800/40";
      case "auditor": return "text-amber-400 bg-amber-950/40 border-amber-800/40";
      default: return "text-cyan-400 bg-cyan-950/40 border-cyan-800/40";
    }
  };
 
  const getRoleLabel = (role: string) => {
    return role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };
 
  return (
    <aside className="w-64 glass-panel border-r border-slate-800/40 flex flex-col h-screen fixed left-0 top-0 z-30">
      {/* Brand Header */}
      <div className="p-6 border-b border-slate-800/40 flex items-center space-x-3">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-500 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-cyan-500/20">
          I
        </div>
        <div>
          <h1 className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400 tracking-tight text-md">
            INDUSMIND AI
          </h1>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">
            Operations Brain
          </p>
        </div>
      </div>
 
      {/* Navigation List */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith("/" + item.id);
          return (
            <button
              key={item.id}
              onClick={() => router.push("/" + item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left ${
                isActive 
                  ? "bg-gradient-to-r from-cyan-600/30 to-blue-600/10 text-cyan-200 border-l-4 border-cyan-400" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? "text-cyan-400" : "text-slate-500"}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
 
      {/* User Information and Footer */}
      <div className="p-4 border-t border-slate-800/40 space-y-4">
        <div className="flex items-center space-x-3 p-3 rounded-2xl bg-slate-900/40 border border-slate-800/30">
          <div className="h-9 w-9 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 border border-slate-700/50">
            <UserCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-semibold text-slate-200 truncate">
              {user?.username}
            </h4>
            <span className={`inline-block px-2 py-0.5 mt-1 rounded text-[9px] font-bold border capitalize ${getRoleColor(user?.role || "engineer")}`}>
              {getRoleLabel(user?.role || "engineer")}
            </span>
          </div>
        </div>
 
        <button
          onClick={logout}
          className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl border border-red-950/40 text-red-400 hover:bg-red-950/20 text-xs font-semibold transition-all"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
