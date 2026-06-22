"use client";

import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { 
  UploadCloud, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  FileSpreadsheet, 
  Image as ImageIcon,
  HelpCircle,
  Play
} from "lucide-react";

interface UploadedFile {
  id: number;
  filename: string;
  file_type: string;
  processed_status: string;
  upload_date: string;
}

export default function UploadPage() {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadHistory, setUploadHistory] = useState<UploadedFile[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchHistory = async () => {
    try {
      const data = await api.documents.list();
      setUploadHistory(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchHistory();
    // Poll history every 8 seconds to see if documents finished processing in the background!
    const interval = setInterval(fetchHistory, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const triggerUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setErrorMsg("");
    setSuccessMsg("");
    
    // Animate orchestrator pipeline steps
    const steps = [
      "Uploading file bytes...",
      "Extracting text (OCR fallback)...",
      "LangGraph Ingesting Nodes & Entities...",
      "Running Compliance scoring checks...",
      "Archiving chunks in FAISS store..."
    ];

    let stepIdx = 0;
    const interval = setInterval(() => {
      if (stepIdx < steps.length) {
        setUploadProgress(steps[stepIdx]);
        stepIdx++;
      }
    }, 1500);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      await api.documents.upload(formData);
      clearInterval(interval);
      setSuccessMsg(`Document '${selectedFile.name}' accepted. LangGraph pipeline triggered in background.`);
      setSelectedFile(null);
      fetchHistory();
    } catch (err: any) {
      clearInterval(interval);
      setErrorMsg(err.message || "Failed to process document. Verify file schema compatibility.");
    } finally {
      setIsUploading(false);
      setUploadProgress("");
    }
  };

  const getFileIcon = (fileType: string) => {
    const ft = fileType.toLowerCase();
    if (ft === "pdf") return <FileText className="h-6 w-6 text-red-400" />;
    if (ft === "xlsx" || ft === "xls") return <FileSpreadsheet className="h-6 w-6 text-emerald-400" />;
    if (["png", "jpg", "jpeg"].includes(ft)) return <ImageIcon className="h-6 w-6 text-blue-400" />;
    return <HelpCircle className="h-6 w-6 text-slate-400" />;
  };

  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "completed") {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/40 text-emerald-400 border border-emerald-900/50">
          <CheckCircle2 className="h-3 w-3" />
          <span>Processed</span>
        </span>
      );
    }
    if (s.startsWith("failed")) {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-950/40 text-red-400 border border-red-900/50" title={status}>
          <AlertTriangle className="h-3 w-3" />
          <span>Failed</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-950/40 text-indigo-400 border border-indigo-900/50 animate-pulse">
        <Clock className="h-3 w-3" />
        <span>Orchestrating</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-slate-100">Document Upload Center</h2>
        <p className="text-xs text-slate-500">Ingest procedures, manuals, inspection logs or image logs to build the graph intelligence.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Upload drop zone */}
        <div className="lg:col-span-2 space-y-4">
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`glass-panel border-2 border-dashed rounded-3xl p-12 text-center transition-all ${
              dragActive ? "border-indigo-500 bg-indigo-950/15" : "border-slate-800/80 hover:border-slate-700"
            }`}
          >
            <input 
              type="file" 
              id="file-upload-input" 
              onChange={handleFileChange}
              accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt"
              className="hidden" 
            />
            
            <div className="flex flex-col items-center space-y-4">
              <div className="h-14 w-14 rounded-2xl bg-indigo-950/30 border border-indigo-900/50 flex items-center justify-center text-indigo-400 shadow-inner">
                <UploadCloud className="h-7 w-7" />
              </div>
              
              {selectedFile ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-200">{selectedFile.name}</p>
                  <p className="text-[11px] text-slate-500">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-200">Drag and drop file here</p>
                  <p className="text-xs text-slate-500">or click to browse filesystem</p>
                  <p className="text-[10px] text-slate-600 font-medium pt-2">
                    PDF, DOCX, XLSX, PNG, JPG, JPEG up to 25MB
                  </p>
                </div>
              )}

              {selectedFile ? (
                <div className="flex space-x-3 pt-2">
                  <button
                    onClick={() => setSelectedFile(null)}
                    disabled={isUploading}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 disabled:opacity-50"
                  >
                    Clear
                  </button>
                  <button
                    onClick={triggerUpload}
                    disabled={isUploading}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Start Extraction</span>
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => document.getElementById("file-upload-input")?.click()}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300"
                >
                  Choose File
                </button>
              )}
            </div>
          </div>

          {/* Running progress view */}
          {isUploading && (
            <div className="glass-panel border border-indigo-900/40 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-indigo-300">{uploadProgress}</span>
                <span className="text-slate-500 font-bold uppercase animate-pulse">Running LangGraph</span>
              </div>
              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full w-2/3 animate-pulse" />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-2xl bg-red-950/40 border border-red-900/50 text-red-300 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-900/50 text-emerald-300 text-xs font-medium">
              {successMsg}
            </div>
          )}
        </div>

        {/* Side Panel: Upload status metrics / help */}
        <div className="space-y-4">
          <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Ingestion Flow Guidelines</h3>
            <div className="space-y-3 text-xs leading-relaxed text-slate-400">
              <p>
                <strong className="text-slate-300">1. Raw Parsing:</strong> Documents are automatically read. Scanned drawings or photos will run OCR fallbacks.
              </p>
              <p>
                <strong className="text-slate-300">2. Extraction:</strong> LLM extracts structural tags (Equipment IDs, Standards, dates) and writes nodes.
              </p>
              <p>
                <strong className="text-slate-300">3. RAG Indexing:</strong> Files are split into sliding chunks and vectorized.
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* History Log Table */}
      <div className="glass-panel border border-slate-800/40 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-800/40 flex justify-between items-center">
          <h3 className="text-sm font-bold text-slate-200">Recent Ingested Logs</h3>
          <span className="text-[10px] text-slate-500 uppercase font-semibold">Real-time status updates</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800/60 bg-slate-900/30 text-slate-500 font-bold uppercase tracking-wider">
                <th className="p-4">Document Title</th>
                <th className="p-4">Type</th>
                <th className="p-4">Upload Date</th>
                <th className="p-4">LangGraph Processing Status</th>
              </tr>
            </thead>
            <tbody>
              {uploadHistory.length > 0 ? (
                uploadHistory.map((doc) => (
                  <tr key={doc.id} className="border-b border-slate-800/30 hover:bg-slate-900/20 text-slate-300 transition-colors">
                    <td className="p-4 font-semibold flex items-center space-x-2">
                      {getFileIcon(doc.file_type)}
                      <span className="truncate max-w-xs">{doc.filename}</span>
                    </td>
                    <td className="p-4 font-bold uppercase text-[10px] text-slate-500">{doc.file_type}</td>
                    <td className="p-4 text-slate-400">
                      {new Date(doc.upload_date).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}
                    </td>
                    <td className="p-4">{getStatusBadge(doc.processed_status)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-600 font-semibold">
                    No documents ingested yet. Drop your first safety SOP or equipment manual above.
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
