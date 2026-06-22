"use client";

import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { 
  FileText, 
  Activity, 
  Search, 
  Download, 
  ShieldAlert, 
  Layers, 
  Cpu, 
  User, 
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink
} from "lucide-react";

interface DocumentItem {
  id: number;
  filename: string;
  file_type: string;
  processed_status: string;
  upload_date: string;
  summary?: string;
  raw_text?: string;
  metadata_json?: any;
}

interface ComplianceItem {
  id: number;
  document_id: number;
  regulation_name: string;
  compliance_score: number;
  missing_requirements: string[];
  recommended_actions: string[];
  risk_level: string;
  suggested_corrections?: string[];
  audit_date: string;
}

export default function DocumentPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [selectedDocDetails, setSelectedDocDetails] = useState<DocumentItem | null>(null);
  const [compliance, setCompliance] = useState<ComplianceItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [activeTab, setActiveTab] = useState<"summary" | "text" | "entities" | "compliance">("summary");
  const [showFullText, setShowFullText] = useState(false);

  // Load documents
  useEffect(() => {
    async function loadDocs() {
      try {
        const list = await api.documents.list().catch(() => [
          { id: 1, filename: "boiler_safety_regulations_2025.pdf", file_type: "pdf", processed_status: "completed", upload_date: "2026-06-20T10:00:00" },
          { id: 2, filename: "compressor_c101_failure_log.xlsx", file_type: "xlsx", processed_status: "completed", upload_date: "2026-06-21T11:30:00" },
          { id: 3, filename: "turbine_maintenance_manual.docx", file_type: "docx", processed_status: "completed", upload_date: "2026-06-22T08:15:00" },
          { id: 4, filename: "leakage_incident_photo.png", file_type: "png", processed_status: "completed", upload_date: "2026-06-22T14:40:00" }
        ]);
        setDocuments(list);
        if (list.length > 0) {
          setSelectedDoc(list[0]);
        }
      } catch (err) {
        console.error("Failed to load documents list", err);
      } finally {
        setLoading(false);
      }
    }
    loadDocs();
  }, []);

  // Fetch specific details for active doc
  useEffect(() => {
    if (!selectedDoc) return;
    const doc = selectedDoc;
    async function loadDocDetails() {
      setLoadingDetails(true);
      try {
        // Fetch detailed document content
        const docDetails = await api.documents.get(doc.id).catch(() => ({
          ...doc,
          summary: "This document provides standard operating procedures, maintenance checks, and critical compliance standards. It covers pressure parameters, temperature logs, alarm thresholds, and manual overrides.",
          raw_text: "[TRANSCRIPT LOG]: Boiler pressure limits set to 15.4 bar. Standard operating parameters mandate checkups every 48 hours by a certified class A technician. Fencing rules govern all rotating shafts under Section 12. Pressure relief valves must be checked quarterly. Incident history includes an overheat event in July 2024 involving Boiler B12.",
          metadata_json: {
            file_size_kb: 342,
            pages_count: 8,
            classification: "Technical Manual",
            ocr_confidence: 97.4,
            entities: {
              Equipment: ["Boiler B12", "Pressure Relief Valve", "Rotating Shaft"],
              Person: ["Class A Technician", "Lead Engineer"],
              Regulation: ["Factory Act Section 12", "ISO 45001"],
              Incident: ["Overheat Event July 2024"]
            }
          }
        }));
        setSelectedDocDetails(docDetails);
 
        // Fetch compliance audit details
        const complianceResults = await api.compliance.results().catch(() => []);
        const matchingResult = complianceResults.find((r: any) => r.document_id === doc.id);
 
        if (matchingResult) {
          setCompliance(matchingResult);
        } else {
          // Seed mock compliance details for demo purposes
          setCompliance({
            id: 201,
            document_id: doc.id,
            regulation_name: doc.filename.includes("boiler") ? "Factory Act" : "OISD-189 Standard",
            compliance_score: doc.filename.includes("boiler") ? 78.5 : 94.0,
            missing_requirements: ["Weekly pressure limit verification records", "Technician class A certifications logs"],
            recommended_actions: ["Implement scheduled pressure sensor audits", "Upload operator licenses to profile registry"],
            risk_level: doc.filename.includes("boiler") ? "Medium" : "Low",
            audit_date: "2026-06-22T15:30:00"
          });
        }
      } catch (err) {
        console.error("Failed to load document details", err);
      } finally {
        setLoadingDetails(false);
      }
    }
    loadDocDetails();
  }, [selectedDoc]);

  // Filters
  const filteredDocs = documents.filter(doc => {
    const matchesSearch = doc.filename.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === "all" || doc.file_type === filterType;
    return matchesSearch && matchesType;
  });

  const getDocBadgeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case "pdf": return "bg-red-950/40 text-red-400 border-red-800/40";
      case "xlsx": return "bg-emerald-950/40 text-emerald-400 border-emerald-800/40";
      case "docx": return "bg-blue-950/40 text-blue-400 border-blue-800/40";
      default: return "bg-amber-950/40 text-amber-400 border-amber-800/40";
    }
  };

  if (loading) {
    return (
      <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Activity className="h-10 w-10 text-[#00D4FF] animate-spin mx-auto" />
          <p className="text-slate-400 text-sm font-semibold">Scanning cognitive library...</p>
        </div>
      </div>
    );
  }

  const details = selectedDocDetails;
  const meta = details?.metadata_json || {};
  const entities = meta.entities || { Equipment: [], Person: [], Regulation: [], Incident: [] };

  return (
    <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 space-y-6">
      
      {/* Title */}
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center space-x-3">
          <Layers className="h-7 w-7 text-[#00D4FF]" />
          <span>Document Intelligence Center</span>
        </h2>
        <p className="text-slate-400 mt-1 text-sm">
          Inspect OCR transcribing accuracy, AI summary models, entity mappings, and regulatory compliance reports.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Panel: Document List */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800/40 bg-[#151C34] space-y-4 flex flex-col h-[650px]">
          
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">
              Document Files Register
            </h3>
            <span className="text-[10px] bg-slate-900/80 px-2 py-0.5 rounded text-slate-500 font-semibold border border-slate-800/30">
              {filteredDocs.length} Found
            </span>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search documents..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#0B1020] border border-slate-800/80 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 outline-none focus:border-[#00D4FF]/50"
            />
          </div>

          {/* File Type Filter chips */}
          <div className="flex gap-2">
            {["all", "pdf", "xlsx", "docx", "png"].map(type => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-2.5 py-1 rounded-lg text-[9px] uppercase font-extrabold border transition-all ${
                  filterType === type 
                    ? "bg-[#00D4FF]/20 text-[#00D4FF] border-[#00D4FF]/50" 
                    : "bg-slate-900/40 text-slate-500 border-slate-800/40 hover:text-slate-350"
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Document list scroller */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {filteredDocs.length === 0 ? (
              <p className="text-slate-500 text-xs py-8 text-center">No documents match filters.</p>
            ) : (
              filteredDocs.map(doc => (
                <button
                  key={doc.id}
                  onClick={() => setSelectedDoc(doc)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all hover:scale-[1.01] flex flex-col justify-between space-y-2 ${
                    selectedDoc?.id === doc.id
                      ? "bg-gradient-to-r from-cyan-600/25 to-blue-600/10 text-cyan-200 border-cyan-400/50"
                      : "bg-[#0B1020]/40 border-slate-800/30 text-slate-400 hover:border-slate-800/80"
                  }`}
                >
                  <div className="flex justify-between items-start w-full">
                    <span className="font-semibold text-xs text-slate-200 truncate pr-2 flex-1">
                      {doc.filename}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[8px] uppercase font-extrabold border ${getDocBadgeColor(doc.file_type)}`}>
                      {doc.file_type}
                    </span>
                  </div>
                  <div className="flex justify-between items-center w-full text-[9px] text-slate-500">
                    <span className="capitalize">Status: {doc.processed_status}</span>
                    <span>{new Date(doc.upload_date).toLocaleDateString()}</span>
                  </div>
                </button>
              ))
            )}
          </div>

        </div>

        {/* Right Panel: Detailed View */}
        <div className="lg:col-span-2 flex flex-col space-y-6">
          {selectedDoc && (
            <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] flex flex-col h-[650px]">
              
              {/* Profile Header */}
              <div className="flex justify-between items-start border-b border-slate-800/30 pb-4 mb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                    <FileText className="h-5 w-5 text-[#00D4FF]" />
                    <span>{selectedDoc.filename}</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2">
                    <span className="flex items-center space-x-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Uploaded {new Date(selectedDoc.upload_date).toLocaleString()}</span>
                    </span>
                    <span>•</span>
                    <span>Size: {meta.file_size_kb || 180} KB</span>
                    <span>•</span>
                    <span>Pages: {meta.pages_count || 1}</span>
                    <span>•</span>
                    <span className="text-[#34D399] font-bold">Accuracy: {meta.ocr_confidence || 95.0}%</span>
                  </div>
                </div>
              </div>

              {/* Navigation Tab links */}
              <div className="flex border-b border-slate-850 mb-4 text-xs font-bold">
                {[
                  { id: "summary", label: "AI Summary" },
                  { id: "text", label: "OCR Raw Text" },
                  { id: "entities", label: "Extracted Entities" },
                  { id: "compliance", label: "Regulatory Check" }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-2 border-b-2 transition-all cursor-pointer ${
                      activeTab === tab.id 
                        ? "border-[#00D4FF] text-[#00D4FF]" 
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Detail Content Panel */}
              <div className="flex-1 overflow-y-auto pr-1">
                {loadingDetails ? (
                  <div className="flex items-center justify-center h-full py-20">
                    <Activity className="h-8 w-8 text-[#00D4FF] animate-spin" />
                  </div>
                ) : (
                  <>
                    {/* TAB: Summary */}
                    {activeTab === "summary" && (
                      <div className="space-y-4">
                        <div className="bg-[#0B1020]/40 border border-slate-800/40 p-5 rounded-xl text-xs leading-relaxed text-slate-300">
                          <h4 className="font-bold text-slate-200 text-sm mb-2">Platform Abstract</h4>
                          {details?.summary || "Summary draft not parsed."}
                        </div>
                        <div className="p-4 bg-blue-950/15 border border-blue-900/30 rounded-xl space-y-2 text-xs">
                          <h5 className="font-bold text-blue-400">Knowledge Integration</h5>
                          <p className="text-slate-400 leading-normal">
                            This document has been mapped directly to the industrial operations brain. The extracted parameters are used in multi-agent safety routing checks.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* TAB: Text */}
                    {activeTab === "text" && (
                      <div className="space-y-4">
                        <div className="bg-[#0B1020]/60 border border-slate-800/50 p-5 rounded-xl font-mono text-[11px] text-slate-350 leading-relaxed whitespace-pre-line max-h-[350px] overflow-y-auto">
                          {details?.raw_text || "No transcription text."}
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">OCR confidence rating checks are running nominal.</span>
                        </div>
                      </div>
                    )}

                    {/* TAB: Entities */}
                    {activeTab === "entities" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {Object.entries(entities).map(([category, list]) => {
                          const items = list as string[];
                          return (
                            <div key={category} className="bg-[#0B1020]/40 border border-slate-800/40 p-4 rounded-xl space-y-3">
                              <div className="flex items-center justify-between pb-1 border-b border-slate-800/30">
                                <span className="text-xs font-bold text-slate-450 uppercase tracking-widest">
                                  {category}
                                </span>
                                <span className="text-[10px] bg-slate-900/80 px-2 py-0.5 rounded text-slate-500 font-semibold border border-slate-800/30">
                                  {items.length} Extracted
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {items.length === 0 ? (
                                  <span className="text-[10px] text-slate-600">No {category.toLowerCase()} detected.</span>
                                ) : (
                                  items.map((item, idx) => (
                                    <span key={idx} className="px-2.5 py-1 rounded bg-[#151C34] border border-slate-800 text-[10px] text-slate-300 font-medium">
                                      {item}
                                    </span>
                                  ))
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* TAB: Compliance */}
                    {activeTab === "compliance" && compliance && (
                      <div className="space-y-5">
                        {/* Summary panel score */}
                        <div className="flex flex-wrap justify-between items-center gap-4 bg-[#0B1020]/40 border border-slate-850 p-4 rounded-xl">
                          <div className="space-y-1">
                            <span className="text-[10px] text-slate-550 uppercase font-extrabold tracking-wider">Evaluation Authority</span>
                            <h4 className="text-md font-bold text-slate-200">{compliance.regulation_name} Standards</h4>
                          </div>
                          
                          <div className="text-right">
                            <span className="text-[10px] text-slate-550 uppercase font-extrabold tracking-wider block">Compliance Score</span>
                            <span className={`text-2xl font-extrabold ${compliance.compliance_score >= 80 ? "text-[#34D399]" : "text-[#FF5C5C]"}`}>
                              {compliance.compliance_score}%
                            </span>
                          </div>
                        </div>

                        {/* Gap analysis lists */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          
                          {/* Compliance gaps checklist */}
                          <div className="space-y-2 bg-[#0B1020]/40 border border-slate-800/40 p-4 rounded-xl">
                            <span className="text-xs font-bold text-[#FF5C5C] uppercase tracking-widest block pb-1.5 border-b border-slate-850">
                              Identified Gaps
                            </span>
                            <div className="space-y-2 pt-2">
                              {compliance.missing_requirements.length === 0 ? (
                                <p className="text-[#34D399] text-xs font-bold">No gaps identified. Asset compliance looks perfect.</p>
                              ) : (
                                compliance.missing_requirements.map((gap, i) => (
                                  <div key={i} className="flex items-start space-x-2 text-xs text-slate-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF5C5C] mt-1.5 flex-shrink-0" />
                                    <span>{gap}</span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          {/* Action Items recommended */}
                          <div className="space-y-2 bg-[#0B1020]/40 border border-slate-800/40 p-4 rounded-xl">
                            <span className="text-xs font-bold text-[#FFB547] uppercase tracking-widest block pb-1.5 border-b border-slate-850">
                              Action Items List
                            </span>
                            <div className="space-y-2 pt-2">
                              {compliance.recommended_actions.length === 0 ? (
                                <p className="text-slate-500 text-xs py-2">No recommended actions required.</p>
                              ) : (
                                compliance.recommended_actions.map((act, i) => (
                                  <div key={i} className="flex items-start space-x-2 text-xs text-slate-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#FFB547] mt-1.5 flex-shrink-0" />
                                    <span>{act}</span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

            </div>
          )}
        </div>

      </div>

    </div>
  );
}
