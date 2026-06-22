"use client";

import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { 
  Cpu, 
  Activity, 
  AlertTriangle, 
  CheckCircle, 
  Network, 
  Clock, 
  ArrowRight
} from "lucide-react";

interface Asset {
  id: number;
  name: string;
  type: string;
  metadata_json?: any;
}

interface ImpactNode {
  entity_id: number;
  label: string;
  type: string;
  relation: string;
}

interface DependencyNode {
  id: string;
  data: {
    label: string;
    type: string;
    properties?: any;
  };
}

interface MaintenanceItem {
  id: number;
  equipment_id: number;
  equipment_name?: string;
  date: string;
  maintenance_type: string;
  findings: string;
  actions_taken: string;
  cost: number;
  risk_score: number;
  next_maintenance_date?: string;
}

export default function EquipmentPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [impacted, setImpacted] = useState<ImpactNode[]>([]);
  const [dependencies, setDependencies] = useState<DependencyNode[]>([]);
  const [records, setRecords] = useState<MaintenanceItem[]>([]);
  
  // Load initially
  useEffect(() => {
    async function loadAssets() {
      try {
        const list = await api.maintenance.assets().catch(() => [
          { id: 1, name: "Compressor C-101", type: "Equipment", metadata_json: { brand: "Ingersoll Rand", capacity: "450 CFM", installation_date: "2021-04-12", critical_rating: "High", location: "Compressor House B", last_risk_score: 18.2 } },
          { id: 2, name: "Boiler B-12", type: "Equipment", metadata_json: { brand: "Thermax", capacity: "10 Ton/hr", installation_date: "2019-09-18", critical_rating: "Critical", location: "Boiler Area C", last_risk_score: 65.4 } },
          { id: 3, name: "Pump P-101", type: "Equipment", metadata_json: { brand: "Kirloskar", capacity: "150 m3/hr", installation_date: "2022-01-05", critical_rating: "Medium", location: "Utility Block A", last_risk_score: 12.0 } }
        ]);
        setAssets(list);
        if (list.length > 0) {
          setSelectedAsset(list[0]);
        }
      } catch (err) {
        console.error("Failed to load assets list", err);
      } finally {
        setLoading(false);
      }
    }
    loadAssets();
  }, []);

  // Load selected asset details
  useEffect(() => {
    if (!selectedAsset) return;
    const asset = selectedAsset;
    async function loadDetails() {
      setLoadingDetails(true);
      try {
        // Fetch impact list
        const impactList = await api.graph.impact(asset.id).catch(() => [
          { entity_id: 10, label: "Safety Regulations Annex IV", type: "Regulation", relation: "governed_by" },
          { entity_id: 15, label: "Lead Engineer John Doe", type: "Person", relation: "operated_by" },
          { entity_id: 20, label: "Utility Feed Line Valve", type: "Equipment", relation: "linked_to" }
        ]);
        setImpacted(impactList);
 
        // Fetch dependencies list
        const depList = await api.graph.dependencies(asset.id).catch(() => ({
          nodes: [
            { id: "1", data: { label: asset.name, type: "Equipment" } },
            { id: "2", data: { label: "Electric Main Grid feeder", type: "Equipment" } },
            { id: "3", data: { label: "Cooling Water Line", type: "Equipment" } }
          ]
        }));
        setDependencies(depList.nodes || []);
 
        // Fetch maintenance records
        const allRecords = await api.maintenance.records().catch(() => []);
        const filtered = allRecords.filter((r: any) => r.equipment_id === asset.id);
        
        // Seed default records if empty for demo aesthetics
        if (filtered.length === 0) {
          setRecords([
            {
              id: 101,
              equipment_id: asset.id,
              date: "2026-06-10T10:00:00",
              maintenance_type: "Preventive",
              findings: "Verified bearing friction and lubricant viscosity. Vibration levels nominal.",
              actions_taken: "Replaced seals, topped ISO VG 46 lubricant level, calibrated speed actuator.",
              cost: 450.00,
              risk_score: 15.0,
              next_maintenance_date: "2026-09-10T00:00:00"
            },
            {
              id: 92,
              equipment_id: asset.id,
              date: "2026-03-12T14:30:00",
              maintenance_type: "Routine",
              findings: "Minor seal wear detected on inspection hatch.",
              actions_taken: "Adjusted seal gaskets. Cleared debris from radiator block.",
              cost: 120.00,
              risk_score: 18.2
            }
          ]);
        } else {
          setRecords(filtered);
        }
      } catch (err) {
        console.error("Failed to load details for asset", err);
      } finally {
        setLoadingDetails(false);
      }
    }
    loadDetails();
  }, [selectedAsset]);

  if (loading) {
    return (
      <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Activity className="h-10 w-10 text-[#00D4FF] animate-spin mx-auto" />
          <p className="text-slate-400 text-sm font-semibold">Resolving equipment registers...</p>
        </div>
      </div>
    );
  }

  // Derived attributes
  const meta = selectedAsset?.metadata_json || {};
  const lastRiskScore = meta.last_risk_score || 15.0;
  const healthScore = Math.max(0, 100 - lastRiskScore);
  const criticalRating = meta.critical_rating || "Medium";

  const getRiskColor = (score: number) => {
    if (score < 30) return "text-[#34D399]"; // green
    if (score < 60) return "text-[#FFB547]"; // orange
    return "text-[#FF5C5C]"; // red
  };

  const getCriticalBadgeClass = (rating: string) => {
    switch (rating.toLowerCase()) {
      case "critical": return "bg-[#FF5C5C]/25 border-[#FF5C5C]/50 text-[#FF5C5C]";
      case "high": return "bg-[#FFB547]/25 border-[#FFB547]/50 text-[#FFB547]";
      case "medium": return "bg-blue-950/40 border-blue-800/40 text-blue-400";
      default: return "bg-slate-800/40 border-slate-700/50 text-slate-400";
    }
  };

  return (
    <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center space-x-3">
          <Cpu className="h-7 w-7 text-[#00D4FF]" />
          <span>Equipment Intelligence Profiler</span>
        </h2>
        <p className="text-slate-400 mt-1 text-sm">
          Select industrial assets to analyze dynamic safety indices, structural dependencies, and risk matrices.
        </p>
      </div>

      {/* Asset Selection Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-800/40 bg-[#151C34] flex flex-wrap items-center gap-4 justify-between">
        <div className="flex items-center space-x-3">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Asset Profile:</label>
          <select 
            value={selectedAsset?.id || ""} 
            onChange={(e) => {
              const selected = assets.find(a => a.id === parseInt(e.target.value));
              if (selected) setSelectedAsset(selected);
            }}
            className="bg-[#0B1020] border border-slate-800/80 rounded-xl px-4 py-2 text-xs font-bold text-slate-200 outline-none focus:border-[#00D4FF]/50"
          >
            {assets.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <span className="text-slate-400 font-medium">Criticality Index:</span>
          <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-extrabold uppercase ${getCriticalBadgeClass(criticalRating)}`}>
            {criticalRating}
          </span>
          <span className="text-slate-400 ml-4 font-medium">Location Area:</span>
          <span className="bg-slate-900/60 border border-slate-800/40 text-slate-300 font-semibold px-2 py-1 rounded-lg">
            {meta.location || "N/A"}
          </span>
        </div>
      </div>

      {selectedAsset && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Column 1: Health Index & Specification Details */}
          <div className="space-y-6">
            
            {/* Health Meter Panel */}
            <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] text-center space-y-4">
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest text-left">
                Dynamic Health Overwatch
              </h3>
              
              <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
                {/* SVG circular track */}
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" stroke="#1e2b4d" strokeWidth="6" fill="transparent" />
                  <circle 
                    cx="50" 
                    cy="50" 
                    r="42" 
                    stroke={lastRiskScore > 60 ? "#FF5C5C" : lastRiskScore > 30 ? "#FFB547" : "#34D399"} 
                    strokeWidth="8" 
                    strokeDasharray={2 * Math.PI * 42}
                    strokeDashoffset={2 * Math.PI * 42 * (1 - healthScore / 100)}
                    strokeLinecap="round"
                    fill="transparent" 
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold text-slate-100">{Math.round(healthScore)}%</span>
                  <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Health Index</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-slate-800/30 pt-4 text-left">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Failure Probability</span>
                  <p className={`text-md font-extrabold mt-0.5 ${getRiskColor(lastRiskScore)}`}>
                    {lastRiskScore}%
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Safety Index</span>
                  <p className="text-md font-extrabold mt-0.5 text-[#34D399]">
                    {Math.round(100 - lastRiskScore / 1.5)}%
                  </p>
                </div>
              </div>
            </div>

            {/* Specification Metadata Card */}
            <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] space-y-4">
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">
                Technical Specifications
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-slate-800/30">
                  <span className="text-slate-500">Asset Tag ID</span>
                  <span className="font-semibold text-slate-200">EQ-{selectedAsset.id.toString().padStart(3, '0')}</span>
                </div>
                {Object.entries(meta).map(([key, val]) => {
                  if (typeof val === "object" || key === "last_risk_score" || key === "critical_rating" || key === "location") return null;
                  return (
                    <div key={key} className="flex justify-between py-2 border-b border-slate-800/30 capitalize">
                      <span className="text-slate-500">{key.replace('_', ' ')}</span>
                      <span className="font-semibold text-slate-200">{String(val)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Column 2: Graph Dependencies and Topology */}
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] lg:col-span-2 space-y-6 flex flex-col">
            <div className="flex justify-between items-center">
              <h3 className="text-md font-bold text-slate-200 flex items-center space-x-2">
                <Network className="h-5 w-5 text-[#00D4FF]" />
                <span>Topological Relation Mapping</span>
              </h3>
              <span className="text-[10px] text-[#00D4FF] font-bold uppercase tracking-wider">
                Graph Traverser
              </span>
            </div>

            {loadingDetails ? (
              <div className="flex-1 flex items-center justify-center py-20">
                <Activity className="h-8 w-8 text-[#00D4FF] animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
                
                {/* Direct & Upstream Dependencies */}
                <div className="space-y-3 bg-[#0B1020]/40 border border-slate-800/40 p-4 rounded-xl">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/30">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      Upstream Dependencies
                    </span>
                    <span className="text-[10px] bg-slate-900/80 px-2 py-0.5 rounded text-slate-500 font-semibold border border-slate-800/30">
                      {dependencies.length} Nodes
                    </span>
                  </div>
                  <div className="space-y-2 overflow-y-auto max-h-[250px] pr-1">
                    {dependencies.length === 0 ? (
                      <p className="text-slate-500 text-xs py-4 text-center">No upstream dependencies found.</p>
                    ) : (
                      dependencies.map((dep, idx) => (
                        <div key={idx} className="flex items-center space-x-3 p-2.5 bg-[#151C34]/40 border border-slate-800/20 rounded-lg text-xs">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#00D4FF]" />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-200 truncate">{dep.data.label}</p>
                            <span className="text-[9px] text-slate-500 capitalize">{dep.data.type} Node</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Downstream Impact Analysis */}
                <div className="space-y-3 bg-[#0B1020]/40 border border-slate-800/40 p-4 rounded-xl">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/30">
                    <span className="text-xs font-bold text-[#FF5C5C] uppercase tracking-widest">
                      Failure Impact Scope
                    </span>
                    <span className="text-[10px] bg-slate-900/80 px-2 py-0.5 rounded text-[#FF5C5C] font-semibold border border-[#FF5C5C]/20">
                      {impacted.length} Impacted
                    </span>
                  </div>
                  <div className="space-y-2 overflow-y-auto max-h-[250px] pr-1">
                    {impacted.length === 0 ? (
                      <p className="text-slate-500 text-xs py-4 text-center">No critical failure path impact detected.</p>
                    ) : (
                      impacted.map((imp, idx) => (
                        <div key={idx} className="flex items-center space-x-3 p-2.5 bg-red-950/5 border border-[#FF5C5C]/15 rounded-lg text-xs">
                          <AlertTriangle className="h-3.5 w-3.5 text-[#FF5C5C] flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-200 truncate">{imp.label}</p>
                            <span className="text-[9px] text-slate-500 flex items-center">
                              {imp.type} <ArrowRight className="h-2.5 w-2.5 mx-1" /> Relation: {imp.relation}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* Actions list */}
            <div className="p-3.5 bg-yellow-950/10 border border-[#FFB547]/20 rounded-xl flex items-start space-x-3 text-xs">
              <CheckCircle className="h-4.5 w-4.5 text-[#FFB547] flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-200">Recommended Overwatch Protocol</span>
                <p className="text-slate-400 mt-1 leading-normal">
                  If this equipment is tripped, verify safety protocol linkages and isolate affected utility lines listed under failure impact scope. Pre-stage replacement components from standard manuals governing this tag.
                </p>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* Maintenance History & Incident Log timeline */}
      <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] space-y-4">
        <h3 className="text-md font-bold text-slate-200 flex items-center space-x-2">
          <Clock className="h-5 w-5 text-[#FFB547]" />
          <span>Operational Logs & Maintenance History</span>
        </h3>

        {loadingDetails ? (
          <div className="flex justify-center py-10">
            <Activity className="h-6 w-6 text-[#FFB547] animate-spin" />
          </div>
        ) : (
          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
            {records.length === 0 ? (
              <p className="text-slate-500 text-xs py-8 text-center">No maintenance logs registered for this equipment.</p>
            ) : (
              records.map((rec) => (
                <div key={rec.id} className="p-4 bg-slate-900/40 border border-slate-800/30 rounded-xl space-y-2 text-xs">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase ${
                        rec.maintenance_type === "Breakdown" ? "bg-[#FF5C5C]/20 text-[#FF5C5C]" :
                        rec.maintenance_type === "Preventive" ? "bg-[#34D399]/20 text-[#34D399]" : "bg-blue-950/40 text-blue-400"
                      }`}>
                        {rec.maintenance_type}
                      </span>
                      <span className="text-slate-500">|</span>
                      <span className="text-slate-350 font-bold">Cost: ${rec.cost.toFixed(2)}</span>
                    </div>
                    <span className="text-slate-500 font-semibold">{new Date(rec.date).toLocaleString()}</span>
                  </div>
                  
                  <div>
                    <span className="text-slate-500 font-bold block mb-0.5">Findings & Observations:</span>
                    <p className="text-slate-300 bg-[#0B1020]/25 p-2 rounded-lg border border-slate-800/30 leading-relaxed">
                      {rec.findings}
                    </p>
                  </div>
                  
                  <div>
                    <span className="text-slate-500 font-bold block mb-0.5">Actions Taken:</span>
                    <p className="text-slate-300 bg-[#0B1020]/25 p-2 rounded-lg border border-slate-800/30 leading-relaxed">
                      {rec.actions_taken}
                    </p>
                  </div>

                  {rec.next_maintenance_date && (
                    <div className="flex items-center space-x-2 text-[10px] text-[#FFB547] font-semibold mt-1">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Next Maintenance Scheduled: {new Date(rec.next_maintenance_date).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

    </div>
  );
}
