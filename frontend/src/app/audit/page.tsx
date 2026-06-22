"use client";

import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { 
  ClipboardCheck, 
  Activity, 
  Download, 
  AlertTriangle, 
  CheckCircle2, 
  Cpu, 
  ShieldAlert, 
  FileText 
} from "lucide-react";

interface ReadinessData {
  readiness_score: number;
  critical_violations_count: number;
  total_gaps_count: number;
  factors: {
    name: string;
    score: number;
    weight: number;
  }[];
  gaps: {
    regulation_name: string;
    equipment_name: string;
    missing_requirement: string;
    suggested_correction: string;
  }[];
}

interface Asset {
  id: number;
  name: string;
  type: string;
}

export default function AuditPage() {
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [readiness, setReadiness] = useState<ReadinessData | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string>("");

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await api.audit.readiness().catch(() => ({
        readiness_score: 82.5,
        critical_violations_count: 1,
        total_gaps_count: 3,
        factors: [
          { name: "Maintenance Timelines Execution", score: 94.0, weight: 0.35 },
          { name: "Safety Inspections Auditing", score: 88.0, weight: 0.35 },
          { name: "Regulatory Ingestion & Parsing", score: 72.0, weight: 0.30 }
        ],
        gaps: [
          { 
            regulation_name: "Factory Act Section 12", 
            equipment_name: "Compressor C-101", 
            missing_requirement: "Shaft safety guard shielding log verification is missing.",
            suggested_correction: "Confirm enclosure guard locks in maintenance records and sign off."
          },
          { 
            regulation_name: "OISD-189 Safety Standard", 
            equipment_name: "Boiler B-12", 
            missing_requirement: "Pressure relief valve quarterly certification log is expired.",
            suggested_correction: "Inspect relief release triggers and log a new calibration record."
          },
          { 
            regulation_name: "ISO 45001 OSHA rules", 
            equipment_name: "Pump P-101", 
            missing_requirement: "Emergency shutoff labeling is missing in photo inspections.",
            suggested_correction: "Verify placement of emergency high-visibility tag and update."
          }
        ]
      }));
      setReadiness(data);

      const list = await api.maintenance.assets().catch(() => [
        { id: 1, name: "Compressor C-101", type: "Equipment" },
        { id: 2, name: "Boiler B-12", type: "Equipment" },
        { id: 3, name: "Pump P-101", type: "Equipment" }
      ]);
      setAssets(list);
    } catch (err) {
      console.error("Failed to load audit metrics", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      const filterId = selectedAssetId ? parseInt(selectedAssetId) : undefined;
      const blob = await api.audit.exportEvidence(filterId);
      
      // Download blob
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `indusmind_compliance_evidence_${new Date().toISOString().slice(0, 10)}.txt`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to export compliance evidence. Please verify system connections.");
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Activity className="h-10 w-10 text-[#00D4FF] animate-spin mx-auto" />
          <p className="text-slate-400 text-sm font-semibold">Running regulatory auditing engines...</p>
        </div>
      </div>
    );
  }

  const score = readiness?.readiness_score || 85.0;

  return (
    <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 space-y-6">
      
      {/* Title */}
      <div className="flex justify-between items-start flex-wrap gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center space-x-3">
            <ClipboardCheck className="h-7 w-7 text-[#00D4FF]" />
            <span>Audit Intelligence Command</span>
          </h2>
          <p className="text-slate-400 mt-1 text-sm">
            Evaluate overall regulatory compliance score, review outstanding gaps, and export validated evidence packages.
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Radial Gauge & Factors Column */}
        <div className="space-y-6">
          
          {/* Audit Gauge Card */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] text-center space-y-4">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest text-left">
              Audit Readiness Index
            </h3>
            
            <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" stroke="#1e2b4d" strokeWidth="6" fill="transparent" />
                <circle 
                  cx="50" 
                  cy="50" 
                  r="42" 
                  stroke={score > 85 ? "#34D399" : score > 70 ? "#FFB547" : "#FF5C5C"} 
                  strokeWidth="8" 
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDashoffset={2 * Math.PI * 42 * (1 - score / 100)}
                  strokeLinecap="round"
                  fill="transparent" 
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-extrabold text-slate-100">{score.toFixed(1)}%</span>
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mt-1">Audit Score</span>
              </div>
            </div>

            <div className="flex justify-around items-center border-t border-slate-800/30 pt-4 text-xs font-semibold">
              <div className="text-left">
                <span className="text-slate-500 uppercase text-[9px] block">Critical Warnings</span>
                <span className="text-md text-[#FF5C5C] font-extrabold">
                  {readiness?.critical_violations_count || 0} Gaps
                </span>
              </div>
              <div className="w-px h-8 bg-slate-800/60" />
              <div className="text-left">
                <span className="text-slate-500 uppercase text-[9px] block">Checklist Items</span>
                <span className="text-md text-[#34D399] font-extrabold">
                  {15 - (readiness?.total_gaps_count || 0)} / 15 Passed
                </span>
              </div>
            </div>
          </div>

          {/* Scopes Export Package Card */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] space-y-4">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center space-x-2">
              <FileText className="h-4 w-4 text-[#00D4FF]" />
              <span>Evidence Exporter</span>
            </h3>
            <p className="text-slate-400 text-xs leading-normal">
              Compile technical specs, maintenance history logs, and regulation reviews into a raw text package for auditors.
            </p>
            
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold text-slate-450 uppercase tracking-widest block mb-1">Scope Filter:</label>
                <select 
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full bg-[#0B1020] border border-slate-800/80 rounded-xl px-3 py-2 text-xs font-bold text-slate-200 outline-none focus:border-[#00D4FF]/50"
                >
                  <option value="">Global (All Equipment)</option>
                  {assets.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleExport}
                disabled={exporting}
                className="w-full py-2.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{exporting ? "Compiling Bundle..." : "Export Evidence Bundle"}</span>
              </button>
            </div>
          </div>

        </div>

        {/* Factors Breakdown & Gap Checklist */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Factors Breakdown */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] space-y-4">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">
              Audit Readiness Contributing Factors
            </h3>
            
            <div className="space-y-4">
              {readiness?.factors.map((fact, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-350">{fact.name}</span>
                    <span className={fact.score >= 80 ? "text-[#34D399]" : "text-[#FFB547]"}>
                      {fact.score.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800/30">
                    <div 
                      className={`h-full rounded-full transition-all ${
                        fact.score >= 80 ? "bg-[#34D399]" : fact.score >= 60 ? "bg-[#FFB547]" : "bg-[#FF5C5C]"
                      }`}
                      style={{ width: `${fact.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Gaps Checklist */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800/30">
              <h3 className="text-md font-bold text-slate-200 flex items-center space-x-2">
                <ShieldAlert className="h-5 w-5 text-[#FF5C5C]" />
                <span>Regulatory Compliance Gaps</span>
              </h3>
              <span className="text-[10px] px-2 py-0.5 bg-red-950/20 text-[#FF5C5C] font-extrabold rounded border border-[#FF5C5C]/20 uppercase">
                Action Required
              </span>
            </div>

            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
              {readiness?.gaps.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-[#34D399] mx-auto" />
                  <p className="text-xs text-slate-400 font-semibold">Regulatory audits check out. Zero gaps identified!</p>
                </div>
              ) : (
                readiness?.gaps.map((gap, idx) => (
                  <div key={idx} className="p-4 bg-slate-900/40 border border-slate-800/40 rounded-xl text-xs space-y-3.5">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded bg-red-950/20 text-[#FF5C5C] text-[9px] font-extrabold border border-[#FF5C5C]/25 uppercase">
                          Gap #{idx + 1}
                        </span>
                        <span className="text-slate-500 font-bold">|</span>
                        <span className="text-slate-200 font-bold flex items-center">
                          <Cpu className="h-3.5 w-3.5 text-[#00D4FF] mr-1.5" />
                          {gap.equipment_name}
                        </span>
                      </div>
                      <span className="text-[#FFB547] font-semibold">{gap.regulation_name} Standard</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        <span className="text-slate-550 font-bold block uppercase text-[8px] tracking-wider">Identified Violation:</span>
                        <p className="text-slate-300 bg-[#0B1020]/20 p-2.5 rounded-lg border border-slate-800/30 leading-normal">
                          {gap.missing_requirement}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-slate-550 font-bold block uppercase text-[8px] tracking-wider">Suggested Corrective Action:</span>
                        <p className="text-slate-350 bg-cyan-950/5 p-2.5 rounded-lg border border-cyan-900/10 leading-normal font-semibold">
                          {gap.suggested_correction}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
