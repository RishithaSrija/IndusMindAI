"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ShieldCheck, HardHat, Lock, User, Mail, ChevronRight, Activity } from "lucide-react";

export default function LandingPage() {
  const { login, registerUser, isLoading } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  
  // Login Form
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  
  // Signup Form
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("engineer");
  
  // States
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!loginUser || !loginPass) {
      setErrorMsg("Please enter both username/email and password.");
      return;
    }
    try {
      await login({ username: loginUser, password: loginPass });
    } catch (err: any) {
      setErrorMsg(err.message || "Login failed. Check server connection or credentials.");
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!username || !email || !password) {
      setErrorMsg("Please fill out all fields.");
      return;
    }
    try {
      await registerUser({ username, email, password, role });
    } catch (err: any) {
      setErrorMsg(err.message || "Registration failed. Username or email might be taken.");
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden px-4 py-12">
      {/* Background Graphic elements */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-96 h-96 rounded-full bg-purple-500/10 blur-[120px] pointer-events-none" />
      
      {/* Main Panel grid */}
      <div className="w-full max-w-5xl grid md:grid-cols-12 gap-8 items-center relative z-10 animate-slideup">
        {/* Left Side: Product Intro */}
        <div className="md:col-span-7 text-left space-y-6">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-950/40 border border-indigo-800/40 text-indigo-400 text-xs font-bold tracking-wide">
            <Activity className="h-4.5 w-4.5 animate-pulse" />
            <span>ET AI Hackathon 2026 Problem Statement 8</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-indigo-400 to-purple-400 leading-tight">
            INDUSMIND AI
          </h1>
          <p className="text-lg font-bold text-slate-300">
            Unified Industrial Knowledge & Operations Brain
          </p>
          <p className="text-sm text-slate-400 leading-relaxed max-w-lg">
            Build regulatory safety compliance compliance matrices, perform Root Cause Analyses on machinery malfunctions, extract relationships via LangGraph orchestrators, and prompt the Expert Copilot.
          </p>
          
          {/* Key Value Badges */}
          <div className="grid grid-cols-2 gap-4 max-w-md pt-4">
            <div className="p-3.5 rounded-2xl bg-slate-900/30 border border-slate-800/40 flex items-start space-x-3">
              <HardHat className="h-5 w-5 text-indigo-400 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-200">Universal Ingestion</h4>
                <p className="text-[10px] text-slate-500">PDF, DOCX, XLSX, OCR Scans</p>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900/30 border border-slate-800/40 flex items-start space-x-3">
              <ShieldCheck className="h-5 w-5 text-purple-400 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-200">Compliance Auditing</h4>
                <p className="text-[10px] text-slate-500">Factory Act, PESO, OISD, ISO</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Auth Form Panel */}
        <div className="md:col-span-5 w-full">
          <div className="glass-panel rounded-3xl border border-slate-800/50 p-8 shadow-2xl relative overflow-hidden">
            {/* Header */}
            <div className="text-center mb-6">
              <h2 className="text-xl font-extrabold text-slate-100">
                {isLogin ? "Operator Sign In" : "Register Credentials"}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Access the Industrial Intelligence System
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-950/40 border border-red-800/40 text-red-300 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {isLogin ? (
              /* --- LOGIN FORM --- */
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Username / Email
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                    <input
                      type="text"
                      value={loginUser}
                      onChange={(e) => setLoginUser(e.target.value)}
                      placeholder="e.g. engineer"
                      className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                    <input
                      type="password"
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-6"
                >
                  <span>{isLoading ? "Signing In..." : "Authenticate"}</span>
                  {!isLoading && <ChevronRight className="h-4 w-4" />}
                </button>
              </form>
            ) : (
              /* --- REGISTER FORM --- */
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Username
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. auditor_john"
                      className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="john@indusmind.ai"
                      className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Authorized System Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl py-2.5 px-4 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="engineer" className="bg-[#090d16] text-slate-300">Operations Engineer</option>
                    <option value="safety_officer" className="bg-[#090d16] text-slate-300">Safety Officer</option>
                    <option value="auditor" className="bg-[#090d16] text-slate-300">Compliance Auditor</option>
                    <option value="admin" className="bg-[#090d16] text-slate-300">System Admin</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-sm font-semibold text-white shadow-lg shadow-purple-600/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-6"
                >
                  <span>{isLoading ? "Creating Account..." : "Create Account"}</span>
                  {!isLoading && <ChevronRight className="h-4 w-4" />}
                </button>
              </form>
            )}

            {/* Switch Mode Link */}
            <div className="text-center mt-6">
              <button
                onClick={() => {
                  setIsLogin(!isLogin);
                  setErrorMsg("");
                }}
                className="text-xs text-slate-400 hover:text-indigo-400 font-medium transition-colors"
              >
                {isLogin ? "Need authorization? Register here" : "Already registered? Sign in here"}
              </button>
            </div>
            
            {/* Quick Demo Credentials Help */}
            {isLogin && (
              <div className="mt-6 pt-4 border-t border-slate-800/30 text-center">
                <span className="text-[10px] text-slate-600 font-semibold tracking-wider block uppercase mb-1">
                  Offline Development Credentials
                </span>
                <span className="text-[10px] text-slate-500 block">
                  Username: <strong className="text-slate-300">engineer</strong> &nbsp;|&nbsp; Password: <strong className="text-slate-300">password123</strong>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
