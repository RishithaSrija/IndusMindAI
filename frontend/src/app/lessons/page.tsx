"use client";
 
import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { 
  AlertTriangle, 
  Activity, 
  CheckSquare, 
  PlusCircle, 
  ChevronRight, 
  Flame,
  FileWarning,
  RefreshCw,
  BookOpenCheck
} from "lucide-react";
 
interface Incident {
  id: number;
  title: string;
  description: string;
  date: string;
  severity: string;
  status: string;
  equipment_name: string;
  root_cause: string;
  preventive_actions: string;
}
 
export default function LessonsPage() {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
 
  // Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [severity, setSeverity] = useState("Medium");
  const [eqName, setEqName] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [formError, setFormError] = useState("");
 
  // Analysis result
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
 
  const loadData = async () => {
    setLoading(true);
    try {
      const data = await api.lessons.incidents();
      setIncidents(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
 
  const triggerAnalysis = async () => {
    setAnalysisLoading(true);
    try {
      const data = await api.lessons.analysis();
      setAnalysis(data);
    } catch (e) {
      console.error(e);
    } finally {
      setAnalysisLoading(false);
    }
  };
 
  useEffect(() => {
    loadData();
    triggerAnalysis();
  }, []);
 
  const handleAddIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !desc.trim() || !eqName.trim()) {
      setFormError("All fields are required.");
      return;
    }
    setSubmitLoading(true);
    setFormError("");
    try {
      await api.lessons.createIncident({
        title,
        description: desc,
        severity,
        equipment_name: eqName
      });
      setShowAddForm(false);
      setTitle("");
      setDesc("");
      setEqName("");
      loadData();
      triggerAnalysis(); // Refresh pattern alerts!
    } catch (err: any) {
      setFormError(err.message || "Failed to log safety hazard.");
    } finally {
      setSubmitLoading(false);
    }
  };
 
  const getSeverityStyle = (sev: string) => {
    switch (sev.toLowerCase()) {
      case "critical": return "text-[#FF5C5C] bg-[#FF5C5C]/10 border-[#FF5C5C]/35";
      case "high": return "text-orange-400 bg-orange-950/20 border-orange-900/30";
      case "medium": return "text-[#FFB547] bg-[#FFB547]/10 border-[#FFB547]/30";
      default: return "text-cyan-400 bg-cyan-950/20 border-cyan-900/30";
    }
  };
 
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1020]">
        <div className="flex items-center space-x-2 text-[#00D4FF]">
          <RefreshCw className="h-6 w-6 animate-spin" />
          <span className="font-semibold">Loading incident intelligence logs...</span>
        </div>
      </div>
    );
  }
 
  return (
    <div className="space-y-6 ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-100 flex items-center space-x-3">
            <BookOpenCheck className="h-7 w-7 text-[#00D4FF]" />
            <span>Failure Lessons & Proactive Alerts</span>
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Browse incident summaries, inspect repeating failure clusters, and review preventive recommended checklists.
          </p>
        </div>
        
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center space-x-1.5 px-4 py-2.5 text-xs font-bold rounded-xl bg-[#151C34] border border-[#1e2b4d] hover:bg-slate-800 text-slate-300 transition-all cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>{showAddForm ? "Close Form" : "Report Near-Miss / Incident"}</span>
        </button>
      </div>
 
      {showAddForm && (
        <div className="glass-panel border border-[#FF5C5C]/25 p-6 rounded-2xl animate-slideup max-w-xl bg-[#151C34]">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center space-x-2">
            <AlertTriangle className="h-4.5 w-4.5 text-[#FF5C5C]" />
            <span>Report Safety Hazard / Near-Miss</span>
          </h3>
          {formError && <div className="mb-4 text-xs text-red-300 bg-red-950/40 border border-red-800/40 p-3 rounded-xl">{formError}</div>}
          
          <form onSubmit={handleAddIncident} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-slate-400 font-bold mb-1">Incident Title / Event</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Pump P-101A primary packing seal gas leak"
                  className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Equipment Name</label>
                <input
                  type="text"
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="e.g. Centrifugal Pump P-101A"
                  className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Hazard Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-305 focus:outline-none focus:border-[#00D4FF]"
                >
                  <option value="Low">Low (No process stop)</option>
                  <option value="Medium">Medium (Local hazard)</option>
                  <option value="High">High (Process line stop)</option>
                  <option value="Critical">Critical (Plant shutdown risk)</option>
                </select>
              </div>
            </div>
            
            <div>
              <label className="block text-slate-400 font-bold mb-1">Describe Incident Circumstances</label>
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Detail the failure timeline, signs of pressure/smoke, automatic trip status, etc..."
                className="w-full h-24 bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
              />
            </div>
 
            <button
              type="submit"
              disabled={submitLoading}
              className="px-4 py-2.5 rounded-xl bg-[#FF5C5C] hover:bg-red-500 text-white font-bold disabled:opacity-50 cursor-pointer shadow-lg"
            >
              {submitLoading ? "Submitting Log..." : "Log Incident"}
            </button>
          </form>
        </div>
      )}
 
      {/* Grid containing analysis summaries and logged events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Dynamic AI Pattern Alerts Box */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl relative overflow-hidden bg-[#151C34]">
            
            <div className="flex justify-between items-center border-b border-slate-800/40 pb-3 mb-4">
              <h3 className="text-md font-bold text-slate-200 flex items-center space-x-2">
                <Flame className="h-5 w-5 text-[#FF5C5C] animate-pulse" />
                <span>AI Safety Pattern & Recurring Wear Alerts</span>
              </h3>
              <button 
                onClick={triggerAnalysis} 
                disabled={analysisLoading}
                className="text-[10px] text-[#00D4FF] hover:text-cyan-300 font-bold uppercase disabled:opacity-50 cursor-pointer"
              >
                {analysisLoading ? "Parsing logs..." : "Recalculate patterns"}
              </button>
            </div>
 
            {analysis ? (
              <div className="space-y-5 text-xs">
                
                {/* Proactive alerts matching resemblance syntax */}
                {analysis.proactive_alerts && analysis.proactive_alerts.length > 0 && (
                  <div className="space-y-2">
                    {analysis.proactive_alerts.map((alert: string, aIdx: number) => (
                      <div key={aIdx} className="p-3.5 rounded-xl bg-[#FF5C5C]/10 border border-[#FF5C5C]/30 text-red-200 font-bold flex items-start space-x-2 shadow-sm">
                        <FileWarning className="h-4.5 w-4.5 shrink-0 text-[#FF5C5C] mt-0.5" />
                        <span>{alert}</span>
                      </div>
                    ))}
                  </div>
                )}
 
                <div className="space-y-4 text-slate-350 leading-relaxed font-medium">
                  <p>
                    <strong className="text-slate-200 block mb-0.5">Detected Repeating Hazard Vector:</strong>
                    {analysis.pattern_detected}
                  </p>
                  <p>
                    <strong className="text-slate-200 block mb-0.5">Recurring issues analysis:</strong>
                    {analysis.recurring_issue_analysis}
                  </p>
                  
                  {/* Preventive checklists */}
                  <div className="space-y-2.5 pt-3 border-t border-slate-800/20">
                    <strong className="text-slate-200 block">Mandated Preventive Action Checklist:</strong>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {analysis.preventive_recommendations?.map((rec: string, rIdx: number) => (
                        <div key={rIdx} className="p-3 rounded-xl bg-[#0B1020] border border-slate-800/40 flex items-start space-x-2.5">
                          <CheckSquare className="h-4 w-4 text-[#00D4FF] shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
 
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500 font-semibold flex flex-col items-center space-y-2">
                <Activity className="h-9 w-9 text-slate-700 animate-pulse" />
                <p>Loading systemic safety evaluations...</p>
              </div>
            )}
 
          </div>
        </div>
 
        {/* Incident/Near Miss Lists sidebar */}
        <div className="space-y-4">
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
            <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center space-x-2">
              <ClipboardListIcon className="h-4.5 w-4.5 text-[#FFB547]" />
              <span>Plant Incident Logs</span>
            </h3>
 
            <div className="space-y-3.5 overflow-y-auto max-h-[550px] pr-1">
              {incidents.map((i) => (
                <div key={i.id} className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/40 space-y-2.5 text-xs">
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-slate-200 truncate max-w-[130px]" title={i.title}>{i.title}</span>
                    <span className={`inline-block px-2 py-0.5 rounded text-[8px] font-bold border capitalize ${getSeverityStyle(i.severity)}`}>
                      {i.severity}
                    </span>
                  </div>
                  <p className="text-[9px] text-slate-500">{new Date(i.date).toLocaleString(undefined, {month: 'short', day: 'numeric', year: 'numeric'})}</p>
                  
                  <p className="text-slate-400 leading-relaxed text-[11px] border-t border-slate-850 pt-1.5 font-medium">
                    {i.description}
                  </p>
                  
                  {i.root_cause && (
                    <div className="p-2.5 bg-slate-950/50 border border-slate-850 rounded-xl text-[10px] text-slate-400">
                      <strong className="text-slate-500 font-bold block text-[8px] uppercase tracking-wider mb-0.5">RCA Cause:</strong>
                      {i.root_cause}
                    </div>
                  )}
                  {i.preventive_actions && (
                    <div className="p-2.5 bg-slate-950/50 border border-slate-850 rounded-xl text-[10px] text-slate-400">
                      <strong className="text-slate-500 font-bold block text-[8px] uppercase tracking-wider mb-0.5">AI Prevention:</strong>
                      {i.preventive_actions}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
 
      </div>
    </div>
  );
}
 
function ClipboardListIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </svg>
  );
}
