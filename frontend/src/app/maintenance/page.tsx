"use client";
 
import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { 
  Wrench, 
  Activity, 
  AlertOctagon, 
  Heart, 
  Clock,
  Play,
  PlusCircle,
  AlertTriangle,
  TrendingUp,
  ShieldAlert,
  Calendar,
  DollarSign
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
 
interface Asset {
  id: number;
  name: string;
  risk_score: number;
  health_score: number;
  failure_probability: number;
  metadata: any;
}
 
interface MaintenanceRecord {
  id: number;
  equipment_id: number;
  equipment_name: string;
  engineer_name: string;
  date: string;
  maintenance_type: string;
  findings: string;
  actions_taken: string;
  cost: number;
  risk_score: number;
  health_score: number;
  failure_probability: number;
  next_maintenance_date?: string;
  suggested_maintenance_actions?: string[];
}
 
export default function MaintenancePage() {
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
 
  // RCA Form states
  const [rcaAssetId, setRcaAssetId] = useState("");
  const [rcaDescription, setRcaDescription] = useState("");
  const [rcaLoading, setRcaLoading] = useState(false);
  const [rcaResult, setRcaResult] = useState<any | null>(null);
  const [rcaError, setRcaError] = useState("");
 
  // Record Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [eqName, setEqName] = useState("");
  const [maintType, setMaintType] = useState("Routine");
  const [findings, setFindings] = useState("");
  const [actionsTaken, setActionsTaken] = useState("");
  const [cost, setCost] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [formError, setFormError] = useState("");
 
  const loadData = async () => {
    setLoading(true);
    try {
      const assetList = await api.maintenance.assets();
      const recordList = await api.maintenance.records();
      setAssets(assetList);
      setRecords(recordList);
      
      if (assetList.length > 0 && !rcaAssetId) {
        setRcaAssetId(assetList[0].id.toString());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
 
  useEffect(() => {
    loadData();
  }, []);
 
  const handleRcaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rcaAssetId || !rcaDescription.trim()) {
      setRcaError("Select equipment and describe the malfunction.");
      return;
    }
    setRcaLoading(true);
    setRcaError("");
    setRcaResult(null);
    try {
      const response = await api.maintenance.rca({
        equipment_id: parseInt(rcaAssetId),
        failure_description: rcaDescription
      });
      setRcaResult(response);
      loadData(); // Refresh to sync scores
    } catch (err: any) {
      setRcaError(err.message || "Failed to compile Root Cause Analysis.");
    } finally {
      setRcaLoading(false);
    }
  };
 
  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eqName.trim() || !findings.trim() || !actionsTaken.trim()) {
      setFormError("All text fields are required.");
      return;
    }
    setSubmitLoading(true);
    setFormError("");
    try {
      await api.maintenance.createRecord({
        equipment_name: eqName,
        maintenance_type: maintType,
        findings,
        actions_taken: actionsTaken,
        cost: parseFloat(cost) || 0.0
      });
      setShowAddForm(false);
      setEqName("");
      setFindings("");
      setActionsTaken("");
      setCost("");
      loadData();
    } catch (err: any) {
      setFormError(err.message || "Failed to log maintenance event.");
    } finally {
      setSubmitLoading(false);
    }
  };
 
  const getRiskLabel = (score: number) => {
    if (score < 25) return { label: "Excellent", color: "text-[#34D399] border-[#34D399]/30 bg-[#34D399]/10" };
    if (score < 50) return { label: "Nominal", color: "text-[#00D4FF] border-[#00D4FF]/30 bg-[#00D4FF]/10" };
    if (score < 75) return { label: "Wear Indicated", color: "text-[#FFB547] border-[#FFB547]/30 bg-[#FFB547]/10" };
    return { label: "Critical Hazard", color: "text-[#FF5C5C] border-[#FF5C5C]/30 bg-[#FF5C5C]/10" };
  };
 
  // Generate Failure trends chart data based on records
  const trendsData = records
    .slice(0, 10)
    .reverse()
    .map((r, idx) => ({
      name: new Date(r.date).toLocaleDateString([], { month: "short", day: "numeric" }),
      RiskScore: r.risk_score || 30.0,
      FailProb: (r.failure_probability || 0.1) * 100
    }));
 
  // Identify upcoming maintenance jobs (records containing future next_maintenance_date)
  const upcomingJobs = records
    .filter(r => r.next_maintenance_date && new Date(r.next_maintenance_date) > new Date())
    .sort((a, b) => new Date(a.next_maintenance_date!).getTime() - new Date(b.next_maintenance_date!).getTime())
    .slice(0, 5);
 
  return (
    <div className="space-y-6 ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-100 flex items-center space-x-3">
            <Wrench className="h-7 w-7 text-[#00D4FF]" />
            <span>Maintenance Intelligence Panel</span>
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Track rotating equipment health scores, model failure trends, and run Root Cause Analysis.
          </p>
        </div>
        
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center space-x-1.5 px-4 py-2.5 text-xs font-bold rounded-xl bg-[#151C34] border border-[#1e2b4d] hover:bg-slate-800 text-slate-350 transition-all cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          <span>{showAddForm ? "Close Form" : "Log Repair Job"}</span>
        </button>
      </div>
 
      {showAddForm && (
        <div className="glass-panel border border-[#00D4FF]/30 p-6 rounded-2xl animate-slideup max-w-xl bg-[#151C34]">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center space-x-2">
            <Wrench className="h-4.5 w-4.5 text-[#00D4FF]" />
            <span>Record Maintenance Event</span>
          </h3>
          {formError && <div className="mb-4 text-xs text-red-300 bg-red-950/40 border border-red-800/40 p-3 rounded-xl">{formError}</div>}
          
          <form onSubmit={handleAddRecord} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Equipment / Tag Name</label>
                <input
                  type="text"
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="e.g. Gas Compressor C101"
                  className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Job Type</label>
                <select
                  value={maintType}
                  onChange={(e) => setMaintType(e.target.value)}
                  className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-350 focus:outline-none focus:border-[#00D4FF]"
                >
                  <option value="Routine">Routine (Clean/Oil)</option>
                  <option value="Preventive">Preventive Calibration</option>
                  <option value="Corrective">Corrective Repair</option>
                  <option value="Breakdown">Breakdown Overhaul</option>
                </select>
              </div>
            </div>
 
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-slate-400 font-bold mb-1">Detailed Findings</label>
                <textarea
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  placeholder="Describe wear levels, sensor values, leaks..."
                  className="w-full h-16 bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-slate-400 font-bold mb-1">Actions Taken</label>
                <textarea
                  value={actionsTaken}
                  onChange={(e) => setActionsTaken(e.target.value)}
                  placeholder="Describe parts replaced, alignments adjusted..."
                  className="w-full h-16 bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
            </div>
 
            <div>
              <label className="block text-slate-400 font-bold mb-1">Job Cost ($ USD)</label>
              <input
                type="number"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="450.00"
                className="w-48 bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
              />
            </div>
 
            <button
              type="submit"
              disabled={submitLoading}
              className="px-4 py-2.5 rounded-xl bg-[#00D4FF] hover:bg-cyan-400 text-[#0B1020] font-bold disabled:opacity-50 cursor-pointer"
            >
              {submitLoading ? "Recording Job..." : "Record Job"}
            </button>
          </form>
        </div>
      )}
 
      {/* 3-Column main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: RCA & Trends */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* RCA diagnostics */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
            <h3 className="text-md font-bold text-slate-200 mb-4 flex items-center space-x-2">
              <AlertOctagon className="h-4.5 w-4.5 text-[#FFB547]" />
              <span>AI Root Cause Analysis (RCA) Diagnostics</span>
            </h3>
 
            <form onSubmit={handleRcaSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-4 items-center">
                <div className="col-span-1">
                  <label className="block text-slate-400 font-bold mb-1">Target Asset</label>
                  <select
                    value={rcaAssetId}
                    onChange={(e) => setRcaAssetId(e.target.value)}
                    className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2.5 text-slate-300 focus:outline-none focus:border-[#00D4FF]"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id} className="bg-[#0B1020]">{a.name}</option>
                    ))}
                  </select>
                </div>
                
                <div className="col-span-2">
                  <label className="block text-slate-400 font-bold mb-1">Failure Symptoms / Alarm Logs</label>
                  <input
                    type="text"
                    value={rcaDescription}
                    onChange={(e) => setRcaDescription(e.target.value)}
                    placeholder="e.g. Flange packing seal leakage and casing heat spike during vibration cycles."
                    className="w-full bg-[#0B1020] border border-slate-800 rounded-xl px-3 py-2.5 text-slate-200 focus:outline-none focus:border-[#00D4FF]"
                  />
                </div>
              </div>
 
              {rcaError && <p className="text-xs text-[#FF5C5C] font-semibold">{rcaError}</p>}
 
              <button
                type="submit"
                disabled={rcaLoading}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#00D4FF] hover:bg-cyan-400 text-[#0B1020] font-bold disabled:opacity-50 cursor-pointer shadow-lg shadow-cyan-500/10"
              >
                {rcaLoading ? (
                  <>
                    <Clock className="h-3.5 w-3.5 animate-spin" />
                    <span>Diagnosing Failure Patterns...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" />
                    <span>Run Diagnostic</span>
                  </>
                )}
              </button>
            </form>
 
            {/* RCA Diagnostics Result */}
            {rcaResult && (
              <div className="mt-6 p-5 rounded-2xl bg-slate-900/30 border border-slate-850 animate-slideup space-y-4 text-xs">
                <div className="flex justify-between items-center border-b border-slate-800/40 pb-3">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">AI Reliability Report</h4>
                  <span className="px-2.5 py-0.5 rounded border text-[10px] font-bold text-[#34D399] border-[#34D399]/30 bg-[#34D399]/10">
                    RCA Diagnostic Complete
                  </span>
                </div>
 
                <div className="space-y-3.5 leading-relaxed text-slate-350 font-medium">
                  <p>
                    <strong className="text-slate-200 block mb-0.5">Likely Root Cause:</strong>
                    {rcaResult.likely_root_cause}
                  </p>
                  <p>
                    <strong className="text-slate-200 block mb-0.5">Contributing Factors:</strong>
                    {rcaResult.contributing_factors}
                  </p>
                  <div className="space-y-1.5">
                    <strong className="text-slate-200 block">Recommended Preventive Actions:</strong>
                    <ul className="space-y-1">
                      {rcaResult.recommended_actions?.map((item: string, idx: number) => (
                        <li key={idx} className="flex items-start space-x-2">
                          <span className="text-[#00D4FF] font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  {/* Related historical incidents */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-800/20">
                    <strong className="text-slate-200 block flex items-center space-x-1">
                      <AlertTriangle className="h-3.5 w-3.5 text-[#FF5C5C]" />
                      <span>Matching Historical Failure Records:</span>
                    </strong>
                    <div className="flex flex-col space-y-1.5">
                      {rcaResult.related_incidents?.map((item: string, idx: number) => (
                        <span key={idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-850 text-slate-400 font-mono text-[9px] font-semibold block">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
 
          {/* Failure Trends Chart */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
            <h3 className="text-md font-bold text-slate-200 mb-4 flex items-center space-x-2">
              <TrendingUp className="h-4.5 w-4.5 text-[#00D4FF]" />
              <span>Failure Probability Trends</span>
            </h3>
            <div className="h-64">
              {trendsData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendsData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorFail" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FF5C5C" stopOpacity={0.25}/>
                        <stop offset="95%" stopColor="#FF5C5C" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e2b4d" opacity={0.3} />
                    <XAxis dataKey="name" stroke="#475569" fontSize={10} tickLine={false} />
                    <YAxis stroke="#475569" fontSize={11} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#151C34", borderColor: "#1e2b4d", color: "#f8fafc" }} />
                    <Area type="monotone" dataKey="FailProb" stroke="#FF5C5C" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFail)" name="Failure Probability %" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500 text-xs text-center py-20">Insufficient logs to compile trends.</p>
              )}
            </div>
          </div>
 
        </div>
 
        {/* Right Column: Asset list & Upcoming actions */}
        <div className="space-y-6">
          
          {/* Asset Health Scores */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
            <h3 className="text-md font-bold text-slate-200 mb-4 flex items-center space-x-2">
              <Heart className="h-4.5 w-4.5 text-[#FF5C5C]" />
              <span>Asset Health Indices</span>
            </h3>
 
            <div className="space-y-3.5 overflow-y-auto max-h-[300px] pr-1">
              {assets.map((a) => {
                const status = getRiskLabel(a.risk_score);
                return (
                  <div key={a.id} className="p-3 bg-[#0B1020] border border-slate-850 rounded-xl space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="font-bold text-slate-200">{a.name}</h4>
                        <p className="text-[9px] text-slate-500 font-semibold uppercase">Tag: {a.metadata?.tag_number || `EQ-${a.id}`}</p>
                      </div>
                      <span className={`inline-block px-2 py-0.5 rounded text-[8px] font-bold border capitalize ${status.color}`}>
                        {status.label}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-850 text-[10px] text-slate-400">
                      <div>
                        <span className="text-slate-500 block font-bold">Health Score</span>
                        <strong className="text-slate-200 font-extrabold">{a.health_score || 100}%</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block font-bold">Risk Index</span>
                        <strong className="text-slate-200 font-extrabold">{a.risk_score || 0}%</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
 
          {/* Upcoming Actions */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
            <h3 className="text-md font-bold text-slate-200 mb-4 flex items-center space-x-2">
              <Calendar className="h-4.5 w-4.5 text-[#34D399]" />
              <span>Scheduled Actions Checklist</span>
            </h3>
            
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {upcomingJobs.length > 0 ? (
                upcomingJobs.map((job) => (
                  <div key={job.id} className="p-3 bg-[#0B1020] border border-slate-850 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-200 truncate max-w-[150px]">{job.equipment_name}</span>
                      <span className="text-[9px] text-[#34D399] font-extrabold bg-[#34D399]/15 border border-[#34D399]/30 px-2 py-0.5 rounded">
                        Scheduled
                      </span>
                    </div>
                    <div className="flex items-center space-x-1 text-[10px] text-slate-450 font-medium">
                      <Clock className="h-3 w-3 text-slate-500" />
                      <span>Due: {new Date(job.next_maintenance_date!).toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'})}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-slate-550 text-xs italic py-8 text-center">No upcoming maintenance actions scheduled.</p>
              )}
            </div>
          </div>
 
        </div>
      </div>
 
      {/* Maintenance Logs table */}
      <div className="glass-panel border border-slate-800/40 rounded-2xl overflow-hidden text-xs bg-[#151C34]">
        <div className="p-5 border-b border-slate-800/40">
          <h3 className="text-md font-bold text-slate-200">Field Maintenance Records</h3>
        </div>
 
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/60 bg-slate-900/30 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="p-4">Equipment</th>
                <th className="p-4">Job Type</th>
                <th className="p-4">Health Impact</th>
                <th className="p-4">Findings</th>
                <th className="p-4">Actions Taken</th>
                <th className="p-4 text-right">Cost ($ USD)</th>
              </tr>
            </thead>
            <tbody>
              {records.length > 0 ? (
                records.map((r) => (
                  <tr key={r.id} className="border-b border-slate-850 hover:bg-slate-900/20 text-slate-350 transition-colors font-medium">
                    <td className="p-4 font-bold text-slate-200">{r.equipment_name}</td>
                    <td className="p-4">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-extrabold bg-[#00D4FF]/10 text-[#00D4FF] border border-[#00D4FF]/30 capitalize">
                        {r.maintenance_type}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center space-x-1 text-slate-300">
                        <span className="font-bold">{r.health_score || 100}%</span>
                        <span className="text-[9px] text-slate-500 font-semibold">(Prob: {(r.failure_probability || 0.05).toFixed(2)})</span>
                      </div>
                    </td>
                    <td className="p-4 max-w-xs truncate" title={r.findings}>{r.findings}</td>
                    <td className="p-4 max-w-xs truncate" title={r.actions_taken}>{r.actions_taken}</td>
                    <td className="p-4 text-right font-extrabold text-[#34D399]">${r.cost.toFixed(2)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-650 font-semibold">
                    No repair records registered.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
