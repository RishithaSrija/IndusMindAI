"use client";
 
import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { 
  Settings as SettingsIcon, 
  KeyRound, 
  ScanLine, 
  Scale, 
  Sliders, 
  Users, 
  Save, 
  RefreshCw,
  CheckCircle2
} from "lucide-react";
 
export default function SettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
 
  // Form State
  const [geminiKey, setGeminiKey] = useState("");
  const [ocrEngine, setOcrEngine] = useState("pytesseract");
  const [languages, setLanguages] = useState<string[]>([]);
  const [autoRotate, setAutoRotate] = useState(true);
  const [rules, setRules] = useState<string[]>([]);
  const [theme, setTheme] = useState("dark");
  const [voiceRate, setVoiceRate] = useState(1.0);
  const [autoAnalyze, setAutoAnalyze] = useState(true);
 
  useEffect(() => {
    fetchSettings();
  }, []);
 
  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await api.settings.get();
      setGeminiKey(res.gemini_api_key || "");
      setOcrEngine(res.ocr_settings?.engine || "pytesseract");
      setLanguages(res.ocr_settings?.languages || ["eng"]);
      setAutoRotate(res.ocr_settings?.auto_rotate ?? true);
      setRules(res.compliance_rules?.checks || []);
      setTheme(res.system_preferences?.theme || "dark");
      setVoiceRate(res.system_preferences?.voice_rate || 1.0);
      setAutoAnalyze(res.system_preferences?.auto_analyze ?? true);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to load configurations");
    } finally {
      setLoading(false);
    }
  };
 
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const payload = {
        gemini_api_key: geminiKey,
        ocr_settings: {
          engine: ocrEngine,
          languages: languages,
          auto_rotate: autoRotate
        },
        compliance_rules: {
          checks: rules
        },
        system_preferences: {
          theme: theme,
          voice_rate: voiceRate,
          auto_analyze: autoAnalyze
        }
      };
      await api.settings.update(payload);
      setSuccessMsg("Settings updated successfully!");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update configurations. Admin/Auditor role required.");
    } finally {
      setSaving(false);
    }
  };
 
  const toggleRule = (rule: string) => {
    if (rules.includes(rule)) {
      setRules(rules.filter(r => r !== rule));
    } else {
      setRules([...rules, rule]);
    }
  };
 
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1020]">
        <div className="flex items-center space-x-2 text-cyan-400">
          <RefreshCw className="h-6 w-6 animate-spin" />
          <span className="font-semibold">Loading platform parameters...</span>
        </div>
      </div>
    );
  }
 
  return (
    <div className="min-h-screen bg-[#0B1020] text-slate-100 p-8 ml-64">
      {/* Title */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center space-x-3 text-cyan-400">
            <SettingsIcon className="h-8 w-8" />
            <span>Platform Configurations</span>
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            Manage system OCR triggers, Gemini models, compliance checklists, and preferences.
          </p>
        </div>
        <div className="text-xs text-slate-500 bg-slate-900/60 border border-slate-800/40 p-2.5 rounded-xl uppercase tracking-wider">
          Role: <span className="text-cyan-400 font-bold">{user?.role}</span>
        </div>
      </div>
 
      {successMsg && (
        <div className="mb-6 p-4 bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 rounded-2xl flex items-center space-x-3 text-sm animate-slideup">
          <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
 
      {errorMsg && (
        <div className="mb-6 p-4 bg-red-950/40 border border-red-500/30 text-red-400 rounded-2xl text-sm animate-slideup">
          {errorMsg}
        </div>
      )}
 
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Gemini API block */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800/40 space-y-6">
          <h2 className="text-lg font-bold text-cyan-400 border-b border-slate-800/40 pb-3 flex items-center space-x-2">
            <KeyRound className="h-5 w-5" />
            <span>AI Brain Integration</span>
          </h2>
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Gemini Pro API Key
            </label>
            <input
              type="password"
              placeholder="••••••••••••••••••••••••••••••••••••"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400 text-slate-200"
            />
            <p className="text-[11px] text-slate-500">
              Leave blank to fall back on the server-configured `.env` variables.
            </p>
          </div>
        </div>
 
        {/* OCR Engine settings */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800/40 space-y-6">
          <h2 className="text-lg font-bold text-cyan-400 border-b border-slate-800/40 pb-3 flex items-center space-x-2">
            <ScanLine className="h-5 w-5" />
            <span>OCR Extraction Rules</span>
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                OCR Engine
              </label>
              <select
                value={ocrEngine}
                onChange={(e) => setOcrEngine(e.target.value)}
                className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400"
              >
                <option value="pytesseract">Tesseract OCR (Local)</option>
                <option value="gemini_vision">Gemini 1.5 Flash Vision</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Languages
              </label>
              <input
                type="text"
                value={languages.join(", ")}
                onChange={(e) => setLanguages(e.target.value.split(",").map(s => s.trim()))}
                className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-400 text-slate-200"
              />
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="autorotate"
              checked={autoRotate}
              onChange={(e) => setAutoRotate(e.target.checked)}
              className="rounded bg-[#0B1020] border-slate-800 text-cyan-500 focus:ring-0 h-4 w-4"
            />
            <label htmlFor="autorotate" className="text-xs font-semibold text-slate-400 uppercase tracking-wider cursor-pointer">
              Automatically detect document page rotation
            </label>
          </div>
        </div>
 
        {/* Compliance checklist settings */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800/40 space-y-6">
          <h2 className="text-lg font-bold text-cyan-400 border-b border-slate-800/40 pb-3 flex items-center space-x-2">
            <Scale className="h-5 w-5" />
            <span>Active Compliance Rules</span>
          </h2>
          <div className="space-y-3">
            {[
              "Factory Act Section 21",
              "OISD-118 Petrochemical",
              "PESO Pressure Vessel Code",
              "ISO 45001 Safety Management",
              "ISO 9001 Quality calibration"
            ].map((rule) => (
              <div
                key={rule}
                onClick={() => toggleRule(rule)}
                className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                  rules.includes(rule)
                    ? "bg-cyan-950/20 border-cyan-500/30 text-cyan-200"
                    : "border-slate-800 hover:border-slate-700 text-slate-400"
                }`}
              >
                <span className="text-sm font-semibold">{rule}</span>
                <div className={`h-5 w-5 rounded-md flex items-center justify-center border ${
                  rules.includes(rule) ? "bg-cyan-500 border-cyan-400 text-[#0B1020]" : "border-slate-800"
                }`}>
                  {rules.includes(rule) && <span className="text-xs font-bold">✓</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
 
        {/* System Preferences settings */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-800/40 space-y-6">
          <h2 className="text-lg font-bold text-cyan-400 border-b border-slate-800/40 pb-3 flex items-center space-x-2">
            <Sliders className="h-5 w-5" />
            <span>System Preferences</span>
          </h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <span>Speech Readout Speed (TTS)</span>
                <span className="text-cyan-400 font-bold">{voiceRate}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={voiceRate}
                onChange={(e) => setVoiceRate(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 bg-slate-900 h-1.5 rounded-lg appearance-none cursor-pointer"
              />
            </div>
 
            <div className="flex items-center justify-between p-3 bg-slate-900/30 rounded-xl border border-slate-800/30">
              <div>
                <h4 className="text-sm font-bold text-slate-200">Auto Ingestion Analysis</h4>
                <p className="text-[11px] text-slate-500">Run entity extraction and FAISS indexing immediately on file upload.</p>
              </div>
              <input
                type="checkbox"
                checked={autoAnalyze}
                onChange={(e) => setAutoAnalyze(e.target.checked)}
                className="rounded bg-[#0B1020] border-slate-800 text-cyan-500 focus:ring-0 h-5 w-5 cursor-pointer"
              />
            </div>
          </div>
        </div>
 
        <div className="lg:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#0B1020] px-6 py-3 rounded-xl font-bold flex items-center space-x-2 cursor-pointer shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02]"
          >
            {saving ? (
              <RefreshCw className="h-5 w-5 animate-spin" />
            ) : (
              <Save className="h-5 w-5" />
            )}
            <span>Save System Parameters</span>
          </button>
        </div>
      </form>
    </div>
  );
}
