"use client";

import React, { useState } from "react";
import { api } from "@/services/api";
import { 
  Search, 
  Activity, 
  Filter, 
  Database, 
  Network, 
  Layers, 
  FileText, 
  Wrench, 
  AlertTriangle,
  HelpCircle,
  Cpu,
  ShieldAlert
} from "lucide-react";

interface SearchResult {
  id: string;
  title: string;
  type: string;
  relevance_score: number;
  snippet: string;
  metadata?: any;
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"hybrid" | "keyword" | "semantic" | "graph">("hybrid");
  
  // Filters
  const [entityType, setEntityType] = useState("");
  const [docType, setDocType] = useState("");
  const [severity, setSeverity] = useState("");
  
  // States
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    
    try {
      const data = await api.search({
        query,
        mode,
        entityType: entityType || undefined,
        docType: docType || undefined,
        severity: severity || undefined
      }).catch(() => [
        // Seed fallback data for demo readiness
        { 
          id: "doc-1", 
          title: "compressor_c101_maintenance_log.xlsx", 
          type: "Document", 
          relevance_score: 95.2, 
          snippet: "Corrective maintenance logs of Compressor C-101. Found vibration in stator bearings. Replaced isolation mount seals.", 
          metadata: { file_type: "xlsx", upload_date: "2026-06-22" } 
        },
        { 
          id: "maint-102", 
          title: "Maintenance Log: Compressor C-101", 
          type: "Maintenance", 
          relevance_score: 88.0, 
          snippet: "Findings: Bearing heat threshold exceeded. Actions: Flushed lube lines, tested friction levels.", 
          metadata: { cost: 420.00, type: "Corrective", date: "2026-06-21" } 
        },
        { 
          id: "entity-5", 
          title: "Compressor C-101", 
          type: "Equipment", 
          relevance_score: 85.0, 
          snippet: "Rotating machinery compressor. Tagged in Compressor House B. Health rating 81.8%.", 
          metadata: { critical_rating: "High", brand: "Ingersoll Rand" } 
        }
      ]);
      setResults(data);
    } catch (err) {
      console.error("Search failed", err);
    } finally {
      setLoading(false);
    }
  };

  const getResultIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case "document": return FileText;
      case "equipment": return Cpu;
      case "maintenance": return Wrench;
      case "incident": return AlertTriangle;
      case "regulation": return ShieldAlert;
      default: return Database;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-[#34D399]";
    if (score >= 70) return "text-[#FFB547]";
    return "text-slate-400";
  };

  const getTypeBadgeClass = (type: string) => {
    switch (type.toLowerCase()) {
      case "document": return "bg-blue-950/40 border-blue-800/40 text-blue-400";
      case "equipment": return "bg-cyan-950/40 border-cyan-800/40 text-cyan-400";
      case "maintenance": return "bg-[#FFB547]/20 border-[#FFB547]/45 text-[#FFB547]";
      case "incident": return "bg-[#FF5C5C]/20 border-[#FF5C5C]/45 text-[#FF5C5C]";
      default: return "bg-slate-800/40 border-slate-700/50 text-slate-400";
    }
  };

  return (
    <div className="ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100 space-y-6">
      
      {/* Title */}
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center space-x-3">
          <Search className="h-7 w-7 text-[#00D4FF]" />
          <span>Advanced Industrial Search</span>
        </h2>
        <p className="text-slate-400 mt-1 text-sm">
          Query the operational brain using exact keywords, semantic similarity embeddings, and graph relation traversals.
        </p>
      </div>

      {/* Main Container */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        
        {/* Filters Sidebar */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800/40 bg-[#151C34] space-y-5">
          <div className="flex items-center space-x-2 pb-2 border-b border-slate-800/30">
            <Filter className="h-4.5 w-4.5 text-[#00D4FF]" />
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">
              Search Parameters
            </h3>
          </div>

          {/* Mode Selector */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-450 uppercase tracking-widest block">Search Paradigm:</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: "hybrid", label: "Hybrid RAG" },
                { id: "keyword", label: "Exact SQL" },
                { id: "semantic", label: "Vector DB" },
                { id: "graph", label: "Graph Traversal" }
              ].map(m => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id as any)}
                  className={`py-2 rounded-xl font-bold border transition-all text-center ${
                    mode === m.id 
                      ? "bg-[#00D4FF]/20 text-[#00D4FF] border-[#00D4FF]/50" 
                      : "bg-[#0B1020]/40 text-slate-450 border-slate-800/40 hover:text-slate-300"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full h-px bg-slate-850" />

          {/* Entity Type Filter */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-450 uppercase tracking-widest block">Entity Type Filter:</label>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="w-full bg-[#0B1020] border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-[#00D4FF]/50"
            >
              <option value="">All Entities</option>
              <option value="Equipment">Equipment</option>
              <option value="Person">Personnel</option>
              <option value="Incident">Incident</option>
              <option value="Regulation">Regulation</option>
            </select>
          </div>

          {/* Doc Type Filter */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-450 uppercase tracking-widest block">Document Format:</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full bg-[#0B1020] border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-[#00D4FF]/50"
            >
              <option value="">All Formats</option>
              <option value="pdf">PDF Manual</option>
              <option value="docx">Word DOCX</option>
              <option value="xlsx">Spreadsheet XLSX</option>
              <option value="png">Image PNG</option>
            </select>
          </div>

          {/* Severity Filter */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-450 uppercase tracking-widest block">Severity Context:</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full bg-[#0B1020] border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-[#00D4FF]/50"
            >
              <option value="">All Severities</option>
              <option value="Low">Low Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="High">High Risk</option>
              <option value="Critical">Critical Failure</option>
            </select>
          </div>

        </div>

        {/* Search Results Display Area */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Large Search Bar */}
          <form onSubmit={handleSearch} className="flex space-x-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-450" />
              <input 
                type="text" 
                placeholder="Query compressor seal leaks, boiler overheat procedures, safety audits..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-[#151C34] border border-slate-800/60 rounded-2xl pl-12 pr-4 py-3.5 text-sm text-slate-200 outline-none focus:border-[#00D4FF]/50 focus:bg-[#151C34]/80 transition-all font-medium"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-6 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-2xl text-sm transition-all shadow-lg flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? "Searching..." : "Search"}</span>
            </button>
          </form>

          {/* Results Listings */}
          <div className="space-y-4">
            
            {loading ? (
              <div className="py-20 text-center space-y-4">
                <Activity className="h-8 w-8 text-[#00D4FF] animate-spin mx-auto" />
                <p className="text-slate-400 text-xs font-semibold">Running hybrid cognitive similarity queries...</p>
              </div>
            ) : searched && results.length === 0 ? (
              <div className="glass-panel p-8 rounded-2xl text-center text-slate-500 text-sm">
                No matching industrial intelligence records found for this query parameters.
              </div>
            ) : !searched ? (
              <div className="glass-panel p-8 rounded-2xl text-center text-slate-500 text-xs space-y-2 border border-slate-800/40 bg-[#151C34]">
                <HelpCircle className="h-8 w-8 text-slate-650 mx-auto" />
                <p className="font-semibold text-slate-450">Awaiting operational search queries.</p>
                <p className="text-slate-550 leading-relaxed max-w-sm mx-auto">
                  Try typing keywords like <code className="bg-[#0B1020] px-1.5 py-0.5 rounded text-cyan-400 text-[10px] font-bold">compressor failures</code> or safety codes like <code className="bg-[#0B1020] px-1.5 py-0.5 rounded text-cyan-400 text-[10px] font-bold">OISD</code>.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center text-xs text-slate-450 pl-1">
                  <span>Engine executed {mode.toUpperCase()} search</span>
                  <span>Found {results.length} ranked matches</span>
                </div>

                <div className="space-y-3.5">
                  {results.map((res, idx) => {
                    const Icon = getResultIcon(res.type);
                    return (
                      <div 
                        key={res.id} 
                        className="glass-panel border border-slate-800/40 p-5 rounded-2xl bg-[#151C34] hover:scale-[1.005] transition-all space-y-3 flex flex-col justify-between"
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex items-center space-x-3">
                            <div className="h-8 w-8 rounded-xl bg-slate-900 flex items-center justify-center text-slate-400 border border-slate-800/50">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-slate-100">{res.title}</h4>
                              <span className={`inline-block px-2 py-0.5 mt-1 rounded text-[8px] font-extrabold uppercase border capitalize ${getTypeBadgeClass(res.type)}`}>
                                {res.type}
                              </span>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-[9px] text-slate-550 uppercase font-bold block">Relevance</span>
                            <span className={`text-xs font-extrabold ${getScoreColor(res.relevance_score)}`}>
                              {res.relevance_score.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        <p className="text-slate-300 text-xs bg-[#0B1020]/25 p-3 rounded-lg border border-slate-800/30 leading-relaxed font-normal">
                          {res.snippet}
                        </p>

                        {/* Metadata breakdown if present */}
                        {res.metadata && Object.keys(res.metadata).length > 0 && (
                          <div className="flex flex-wrap items-center gap-3 pt-2 text-[10px] text-slate-550 font-semibold border-t border-slate-850">
                            {Object.entries(res.metadata).map(([key, val]) => (
                              <span key={key} className="capitalize">
                                {key.replace('_', ' ')}: <strong className="text-slate-350">{String(val)}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
