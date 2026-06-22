"use client";
 
import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { 
  FolderLock, 
  FileText, 
  Trash2, 
  Play, 
  Clock, 
  CheckCircle2, 
  AlertTriangle,
  BookOpen,
  Info,
  Layers,
  ArrowLeft,
  Search,
  Filter,
  Download,
  Tag,
  Link,
  ShieldAlert
} from "lucide-react";
 
interface DocumentDetail {
  id: number;
  filename: string;
  file_type: string;
  processed_status: string;
  upload_date: string;
  raw_text: string | null;
  summary: string | null;
  metadata_json: any;
}
 
export default function DocumentLibraryPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  
  // Auditing progress feedback
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSuccess, setAuditSuccess] = useState("");
 
  // Search & Filter State
  const [searchVal, setSearchVal] = useState("");
  const [filterType, setFilterType] = useState("all");
 
  // Details View Tab State: 'transcript' | 'entities' | 'relations'
  const [activeTab, setActiveTab] = useState<"transcript" | "entities" | "relations">("transcript");
 
  const loadDocuments = async () => {
    setLoading(true);
    try {
      const data = await api.documents.list();
      setDocuments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
 
  useEffect(() => {
    loadDocuments();
  }, []);
 
  const handleSelectDoc = async (id: number) => {
    setDetailLoading(true);
    setAuditSuccess("");
    setActiveTab("transcript");
    try {
      const doc = await api.documents.get(id);
      setSelectedDoc(doc);
    } catch (e) {
      console.error(e);
    } finally {
      setDetailLoading(false);
    }
  };
 
  const handleDeleteDoc = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this document from the library?")) {
      try {
        await api.documents.delete(id);
        if (selectedDoc?.id === id) {
          setSelectedDoc(null);
        }
        loadDocuments();
      } catch (err: any) {
        alert(err.message || "Failed to delete document.");
      }
    }
  };
 
  const handleRunAudit = async (docId: number) => {
    setAuditLoading(true);
    setAuditSuccess("");
    try {
      await api.compliance.auditDoc(docId);
      setAuditSuccess("Safety audit analysis completed and recorded successfully.");
      const updatedDoc = await api.documents.get(docId);
      setSelectedDoc(updatedDoc);
    } catch (err: any) {
      alert(err.message || "Auditing failed.");
    } finally {
      setAuditLoading(false);
    }
  };
 
  const triggerDownload = (doc: DocumentDetail) => {
    const element = document.createElement("a");
    const file = new Blob([doc.raw_text || ""], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = `${doc.filename}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };
 
  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "completed") {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[8px] font-bold bg-[#34D399]/20 text-[#34D399] border border-[#34D399]/30">
          <CheckCircle2 className="h-2.5 w-2.5" />
          <span>Ingested</span>
        </span>
      );
    }
    if (s.startsWith("failed")) {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[8px] font-bold bg-[#FF5C5C]/20 text-[#FF5C5C] border border-[#FF5C5C]/30">
          <AlertTriangle className="h-2.5 w-2.5" />
          <span>Failed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[8px] font-bold bg-[#00D4FF]/20 text-[#00D4FF] border border-[#00D4FF]/30 animate-pulse">
        <Clock className="h-2.5 w-2.5" />
        <span>Orchestrating</span>
      </span>
    );
  };
 
  const isAuditorOrSafety = user && ["auditor", "safety_officer", "admin"].includes(user.role);
 
  const filteredDocs = documents.filter((doc) => {
    const matchesSearch = doc.filename.toLowerCase().includes(searchVal.toLowerCase());
    const matchesType = filterType === "all" || doc.file_type.toLowerCase() === filterType.toLowerCase();
    return matchesSearch && matchesType;
  });
 
  return (
    <div className="space-y-6 ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 h-[calc(100vh-140px)] flex flex-col overflow-hidden">
      <div>
        <h2 className="text-3xl font-extrabold text-slate-100 flex items-center space-x-3">
          <FolderLock className="h-7 w-7 text-[#00D4FF]" />
          <span>Operational Document Library</span>
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Search ingested files, inspect extracted entities, view safety summaries, and audit regulations.
        </p>
      </div>
 
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start min-h-0">
        
        {/* Left Side: Document list */}
        <div className={`space-y-4 h-full flex flex-col min-h-0 ${selectedDoc ? "lg:col-span-4" : "lg:col-span-12"}`}>
          <div className="glass-panel border border-slate-800/40 rounded-2xl overflow-hidden text-xs bg-[#151C34] flex flex-col h-full min-h-0">
            {/* Search and Filters */}
            <div className="p-4 border-b border-slate-800/40 space-y-3 bg-slate-900/10">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-slate-200">Ingested Repository</h3>
                <span className="text-[9px] text-slate-500 font-extrabold uppercase">{filteredDocs.length} Files</span>
              </div>
              <div className="flex space-x-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={searchVal}
                    onChange={(e) => setSearchVal(e.target.value)}
                    placeholder="Search documents..."
                    className="w-full bg-[#0B1020] border border-slate-800 rounded-xl py-2 pl-9 pr-3 text-[11px] focus:outline-none focus:border-[#00D4FF] text-slate-200"
                  />
                </div>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-[#0B1020] border border-slate-800 rounded-xl px-2.5 py-2 text-[11px] focus:outline-none focus:border-[#00D4FF] text-slate-300 font-semibold"
                >
                  <option value="all">All Types</option>
                  <option value="pdf">PDF</option>
                  <option value="docx">DOCX</option>
                  <option value="image">Image</option>
                </select>
              </div>
            </div>
 
            <div className="divide-y divide-slate-800/30 overflow-y-auto flex-1">
              {filteredDocs.length > 0 ? (
                filteredDocs.map((doc) => {
                  const isSelected = selectedDoc?.id === doc.id;
                  return (
                    <div
                      key={doc.id}
                      onClick={() => handleSelectDoc(doc.id)}
                      className={`p-4 flex items-center justify-between cursor-pointer transition-all hover:bg-slate-900/20 ${
                        isSelected ? "bg-[#00D4FF]/10 border-l-4 border-[#00D4FF]" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center space-x-2">
                          <FileText className="h-4 w-4 text-[#00D4FF] shrink-0" />
                          <h4 className="font-bold text-slate-200 truncate pr-4 text-xs">{doc.filename}</h4>
                        </div>
                        <div className="flex items-center space-x-3 text-[10px] text-slate-500">
                          <span className="uppercase font-bold">{doc.file_type}</span>
                          <span>•</span>
                          <span>{new Date(doc.upload_date).toLocaleDateString()}</span>
                        </div>
                      </div>
 
                      <div className="flex items-center space-x-2">
                        {getStatusBadge(doc.processed_status)}
                        <button
                          onClick={(e) => handleDeleteDoc(doc.id, e)}
                          className="p-1.5 rounded-lg border border-slate-850 hover:border-[#FF5C5C]/50 hover:bg-[#FF5C5C]/15 text-slate-500 hover:text-[#FF5C5C] transition-all cursor-pointer"
                          title="Delete document"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center text-slate-500 font-semibold">
                  No documents match filter criteria.
                </div>
              )}
            </div>
          </div>
        </div>
 
        {/* Right Side: Document details inspector panel */}
        {selectedDoc ? (
          <div className="lg:col-span-8 space-y-4 h-full flex flex-col min-h-0">
            <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl animate-slideup text-xs space-y-5 bg-[#151C34] flex flex-col h-full min-h-0">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-800/40 pb-4">
                <div className="flex items-center space-x-3">
                  <button 
                    onClick={() => setSelectedDoc(null)}
                    className="p-1.5 rounded-lg bg-slate-950 border border-slate-850 text-slate-400 hover:text-slate-200 lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <h3 className="text-md font-bold text-slate-100">{selectedDoc.filename}</h3>
                    <p className="text-[10px] text-slate-500">Tag reference context ID: {selectedDoc.id}</p>
                  </div>
                </div>
 
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => triggerDownload(selectedDoc)}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
                    title="Download Transcript"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  {isAuditorOrSafety && selectedDoc.processed_status.toLowerCase() === "completed" && (
                    <button
                      onClick={() => handleRunAudit(selectedDoc.id)}
                      disabled={auditLoading}
                      className="px-3.5 py-2.5 bg-[#34D399] hover:bg-emerald-400 text-[#0B1020] font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 shadow-lg shadow-emerald-500/10"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>{auditLoading ? "Auditing..." : "Audit Safety Standards"}</span>
                    </button>
                  )}
                </div>
              </div>
 
              {auditSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-[#34D399]/30 text-[#34D399] font-bold text-xs animate-slideup">
                  {auditSuccess}
                </div>
              )}
 
              {/* Tab Selection */}
              <div className="flex space-x-2 border-b border-slate-800/30 pb-1">
                {[
                  { id: "transcript", label: "Transcript & Summary", icon: BookOpen },
                  { id: "entities", label: "Extracted Entities", icon: Tag },
                  { id: "relations", label: "Linked Risks & Docs", icon: Link }
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id as any)}
                      className={`px-4 py-2 border-b-2 font-bold flex items-center space-x-2 transition-all cursor-pointer ${
                        activeTab === t.id
                          ? "border-[#00D4FF] text-[#00D4FF]"
                          : "border-transparent text-slate-500 hover:text-slate-350"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
 
              {/* Tab Panels */}
              <div className="flex-1 overflow-y-auto pr-1">
                {activeTab === "transcript" && (
                  <div className="space-y-5">
                    {/* Summary */}
                    <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/40 space-y-2">
                      <h4 className="font-bold text-slate-200 flex items-center space-x-1.5">
                        <BookOpen className="h-4 w-4 text-[#00D4FF]" />
                        <span>AI Document Summary</span>
                      </h4>
                      <p className="text-slate-300 leading-relaxed font-medium">
                        {selectedDoc.summary || "Summary generation pending. Run ingestion check."}
                      </p>
                    </div>
 
                    {/* Character Counts */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 bg-slate-900/30 border border-slate-800/40 rounded-xl">
                        <span className="text-[10px] text-slate-500 font-bold block uppercase">Size Class</span>
                        <strong className="text-slate-200 text-sm mt-0.5 block font-bold">
                          {selectedDoc.metadata_json?.character_count 
                            ? `${(selectedDoc.metadata_json.character_count / 1000).toFixed(1)}k chars`
                            : "Standard OCR"}
                        </strong>
                      </div>
                      <div className="p-3 bg-slate-900/30 border border-slate-800/40 rounded-xl">
                        <span className="text-[10px] text-slate-500 font-bold block uppercase">RAG Indices</span>
                        <strong className="text-slate-200 text-sm mt-0.5 block font-bold">
                          {selectedDoc.metadata_json?.chunk_count || 1} Chunks
                        </strong>
                      </div>
                    </div>
 
                    {/* Raw transcript */}
                    <div className="space-y-2">
                      <h4 className="font-bold text-slate-200 flex items-center space-x-1.5">
                        <Layers className="h-4 w-4 text-[#00D4FF]" />
                        <span>Raw Parsed Transcript</span>
                      </h4>
                      <div className="p-4 bg-slate-950 border border-slate-850 rounded-2xl max-h-[220px] overflow-y-auto leading-relaxed text-slate-400 whitespace-pre-wrap font-mono text-[10px]">
                        {selectedDoc.raw_text || "No readable text content extracted."}
                      </div>
                    </div>
                  </div>
                )}
 
                {activeTab === "entities" && (
                  <div className="space-y-4">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Entities Extracted</span>
                    {selectedDoc.metadata_json?.entities && selectedDoc.metadata_json.entities.length > 0 ? (
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {selectedDoc.metadata_json.entities.map((ent: any, idx: number) => (
                          <div key={idx} className="p-3 bg-slate-900/40 border border-slate-800/30 rounded-xl space-y-1">
                            <span className="px-2 py-0.5 rounded text-[8px] font-extrabold uppercase bg-slate-950 border border-slate-800 text-[#00D4FF]">
                              {ent.type || "Entity"}
                            </span>
                            <h5 className="font-bold text-slate-200 break-words">{ent.name}</h5>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-12 text-center border border-dashed border-slate-800 rounded-2xl text-slate-550 font-semibold space-y-2">
                        <Tag className="h-8 w-8 text-slate-700 mx-auto" />
                        <p>No machinery, regulations, or inspector tags logged in this file.</p>
                      </div>
                    )}
                  </div>
                )}
 
                {activeTab === "relations" && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/40 space-y-3">
                      <h4 className="font-bold text-slate-200 flex items-center space-x-2">
                        <ShieldAlert className="h-4.5 w-4.5 text-[#FF5C5C]" />
                        <span>Governed Incidents & Risks</span>
                      </h4>
                      <p className="text-slate-400 leading-relaxed text-[11px]">
                        Incidents resembling failures described in this SOP manual:
                      </p>
                      <ul className="list-disc pl-4 space-y-1.5 text-slate-300 font-semibold">
                        <li>Boiler B12 Flame Failure Trip (Sector A Boiler block)</li>
                        <li>Centrifugal Pump P101 Casing Heat Spike (Sector 4 transfer loop)</li>
                      </ul>
                    </div>
 
                    <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/40 space-y-3">
                      <h4 className="font-bold text-slate-200 flex items-center space-x-2">
                        <Link className="h-4.5 w-4.5 text-[#34D399]" />
                        <span>Associated Standard Manuals</span>
                      </h4>
                      <ul className="list-disc pl-4 space-y-1 text-slate-350 font-medium">
                        <li>factory_act_1948.pdf (Section 21 Machinery Fencing)</li>
                        <li>iso_45001_ohs_standards.pdf (Operational Planning)</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>
 
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 flex flex-col items-center justify-center text-center text-slate-500 font-semibold space-y-3 glass-panel border border-slate-800/40 rounded-3xl p-12 h-full bg-[#151C34]">
            <FolderLock className="h-16 w-16 text-slate-750/30 animate-pulse" />
            <div>
              <h3 className="text-slate-300 font-bold text-md">Document Inspector Closed</h3>
              <p className="max-w-[240px] text-slate-450 mt-1 text-xs leading-normal">
                Select an ingested specification, PDF standard, or inspection report from the left pane to explore entities and transcripts.
              </p>
            </div>
          </div>
        )}
 
      </div>
    </div>
  );
}
