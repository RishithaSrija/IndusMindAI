"use client";
 
import React, { useState, useEffect, useRef } from "react";
import { api } from "@/services/api";
import { 
  Send, 
  Bot, 
  User, 
  Trash2, 
  FileText, 
  HelpCircle,
  Clock,
  Layers,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Play
} from "lucide-react";
 
interface Message {
  sender: "user" | "bot";
  text: string;
  confidence_score?: number;
  evidence_count?: number;
  source_documents?: string[];
  related_questions?: string[];
}
 
const CircularGauge = ({ score }: { score: number }) => {
  const radius = 24;
  const stroke = 4;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  
  let color = "stroke-[#FF5C5C]"; // Danger
  if (score >= 80) color = "stroke-[#34D399]"; // Success
  else if (score >= 50) color = "stroke-[#FFB547]"; // Warning
 
  return (
    <div className="flex flex-col items-center justify-center p-2.5 bg-[#0B1020] rounded-xl border border-slate-800/40 w-24 flex-shrink-0">
      <div className="relative inline-flex items-center justify-center">
        <svg className="w-14 h-14 transform -rotate-90">
          <circle
            className="stroke-slate-850"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={28}
            cy={28}
          />
          <circle
            className={`${color} transition-all duration-500`}
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={circumference + ' ' + circumference}
            style={{ strokeDashoffset }}
            r={normalizedRadius}
            cx={28}
            cy={28}
          />
        </svg>
        <span className="absolute text-[10px] font-black text-slate-100">{Math.round(score)}%</span>
      </div>
      <span className="text-[7px] uppercase tracking-widest text-slate-500 font-bold mt-1 text-center">Confidence</span>
    </div>
  );
};
 
export default function CopilotPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [selectedConfidence, setSelectedConfidence] = useState<number | null>(null);
  
  // Voice synthesis / Speech recognition states
  const [isListening, setIsListening] = useState(false);
  const [voiceActive, setVoiceActive] = useState(true);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
 
  const fetchHistory = async () => {
    try {
      const history = await api.copilot.history();
      if (history.length > 0) {
        const formatted = history.reverse().map((h: any) => {
          // Check if metadata contains the keys
          const sourceDocs = h.sources_json?.source_documents || [];
          const confidence = h.sources_json?.confidence_score || 85;
          return [
            { sender: "user", text: h.message } as Message,
            { 
              sender: "bot", 
              text: h.response,
              confidence_score: confidence,
              evidence_count: sourceDocs.length,
              source_documents: sourceDocs
            } as Message
          ];
        }).flat();
        setMessages(formatted);
      } else {
        setDefaultWelcome();
      }
    } catch (e) {
      console.error(e);
      setDefaultWelcome();
    }
  };
 
  const setDefaultWelcome = () => {
    setMessages([
      {
        sender: "bot",
        text: "System Online. I am your LangGraph Industrial Query Orchestrator. Speak or type your request. I route queries directly to specialized agent sub-nodes (Compliance, Maintenance, Lessons, Graph) and compile standard confidence RAG reports.",
        confidence_score: 95,
        evidence_count: 5,
        source_documents: ["Standard Operating Manual"],
        related_questions: [
          "Show all incidents related to Boiler B12",
          "What safety procedure governs fencing of rotating machinery?",
          "Run a root cause analysis for Reactor R101 pressure surge"
        ]
      }
    ]);
  };
 
  useEffect(() => {
    fetchHistory();
    setupSpeechRecognition();
  }, []);
 
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);
 
  const setupSpeechRecognition = () => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = "en-US";
        
        rec.onstart = () => {
          setIsListening(true);
        };
        
        rec.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInputVal(transcript);
          sendMessage(transcript);
        };
        
        rec.onerror = (err: any) => {
          console.error("Speech API Error", err);
          setIsListening(false);
        };
        
        rec.onend = () => {
          setIsListening(false);
        };
        
        recognitionRef.current = rec;
      }
    }
  };
 
  const toggleSpeechRecognition = () => {
    if (!recognitionRef.current) {
      alert("Browser Speech Recognition API not supported in this browser. Please use Chrome/Edge.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };
 
  const speakText = (text: string) => {
    if (typeof window !== "undefined" && window.speechSynthesis && voiceActive) {
      window.speechSynthesis.cancel();
      // Strip markdown syntax
      const clean = text.replace(/[*#_`[\]()]/g, "");
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };
 
  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    
    setMessages(prev => [...prev, { sender: "user", text }]);
    setInputVal("");
    setLoading(true);
    setSelectedDocs([]);
    setSelectedConfidence(null);
 
    try {
      // Call LangGraph orchestrator endpoint!
      const response = await api.copilot.orchestrate(text);
      
      const newBotMsg: Message = {
        sender: "bot",
        text: response.generated_answer,
        confidence_score: response.confidence_score,
        evidence_count: response.evidence_count,
        source_documents: response.source_documents
      };
 
      setMessages(prev => [...prev, newBotMsg]);
      setSelectedDocs(response.source_documents || []);
      setSelectedConfidence(response.confidence_score);
      
      // Voice feedback
      speakText(response.generated_answer);
    } catch (err: any) {
      const errMsg = `Orchestration routing failure: ${err.message}. Make sure Gemini is reachable.`;
      setMessages(prev => [...prev, {
        sender: "bot",
        text: errMsg,
        confidence_score: 0,
        evidence_count: 0,
        source_documents: []
      }]);
      speakText("Orchestrator failed to route query.");
    } finally {
      setLoading(false);
    }
  };
 
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputVal);
  };
 
  const handleClearHistory = async () => {
    if (confirm("Are you sure you want to clear chat history?")) {
      try {
        await api.copilot.clearHistory();
        window.speechSynthesis?.cancel();
        setDefaultWelcome();
      } catch (e) {
        console.error(e);
      }
    }
  };
 
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-140px)] ml-64 p-8 bg-[#0B1020] text-slate-100">
      
      {/* Chat Windows panel */}
      <div className="lg:col-span-3 glass-panel border border-slate-800/40 rounded-3xl flex flex-col overflow-hidden h-full bg-[#151C34]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800/40 flex justify-between items-center bg-slate-900/10">
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-[#00D4FF]/25 border border-[#00D4FF]/30 flex items-center justify-center text-[#00D4FF]">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-200">AI Operations Brain Copilot</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Multi-Agent Orchestrator Node</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setVoiceActive(!voiceActive)}
              className={`p-2.5 rounded-xl transition-all border ${
                voiceActive 
                  ? "text-[#34D399] border-[#34D399]/30 bg-[#34D399]/10" 
                  : "text-slate-500 border-slate-800 hover:text-slate-400"
              }`}
              title={voiceActive ? "Mute Readout" : "Unmute Readout"}
            >
              {voiceActive ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={handleClearHistory}
              className="p-2.5 text-slate-500 hover:text-[#FF5C5C] hover:bg-[#FF5C5C]/15 border border-transparent hover:border-[#FF5C5C]/20 rounded-xl transition-all"
              title="Clear Chat Logs"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
 
        {/* Message logs */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, idx) => {
            const isBot = msg.sender === "bot";
            return (
              <div 
                key={idx} 
                onClick={() => {
                  if (isBot) {
                    setSelectedDocs(msg.source_documents || []);
                    setSelectedConfidence(msg.confidence_score || 0);
                  }
                }}
                className={`flex space-x-3 max-w-3xl cursor-pointer ${isBot ? "" : "ml-auto flex-row-reverse space-x-reverse"}`}
              >
                <div className={`h-8 w-8 rounded-full border flex items-center justify-center shrink-0 ${
                  isBot 
                    ? "bg-slate-900 border-slate-800 text-[#00D4FF]" 
                    : "bg-[#00D4FF] border-[#00D4FF] text-[#0B1020]"
                }`}>
                  {isBot ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                </div>
 
                <div className="space-y-2.5 max-w-full">
                  <div className={`px-4 py-3 rounded-2xl text-xs leading-relaxed ${
                    isBot 
                      ? "bg-slate-900/60 border border-slate-850 text-slate-200" 
                      : "bg-[#00D4FF]/10 border border-[#00D4FF]/25 text-[#00D4FF]"
                  }`}>
                    {msg.text}
                  </div>
 
                  {/* Visual Confidence Badge and Evidence Count */}
                  {isBot && msg.confidence_score !== undefined && (
                    <div className="flex flex-wrap gap-2 items-center text-[10px]">
                      <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full border ${
                        msg.confidence_score >= 80 ? "text-[#34D399] border-[#34D399]/30 bg-[#34D399]/10" :
                        msg.confidence_score >= 50 ? "text-[#FFB547] border-[#FFB547]/30 bg-[#FFB547]/10" :
                        "text-[#FF5C5C] border-[#FF5C5C]/30 bg-[#FF5C5C]/10"
                      }`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                        <span>Confidence:</span>
                        <strong className="font-extrabold">{msg.confidence_score}%</strong>
                      </span>
                      {msg.evidence_count !== undefined && (
                        <span className="px-2 py-0.5 rounded-full border border-slate-800 bg-slate-900 text-slate-400">
                          Evidence Count: <strong className="text-slate-200">{msg.evidence_count}</strong>
                        </span>
                      )}
                      
                      {/* Document citations inline */}
                      {msg.source_documents?.map((doc, dIdx) => (
                        <span 
                          key={dIdx} 
                          className="inline-flex items-center space-x-1 px-2 py-0.5 rounded border border-slate-800 bg-slate-900 text-slate-400 cursor-pointer hover:border-slate-700 hover:text-slate-200"
                        >
                          <FileText className="h-3 w-3 text-[#00D4FF]" />
                          <span className="max-w-[100px] truncate">{doc}</span>
                        </span>
                      ))}
                    </div>
                  )}
 
                  {/* Suggested questions */}
                  {isBot && msg.related_questions && msg.related_questions.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Suggested Queries</p>
                      <div className="flex flex-col space-y-1">
                        {msg.related_questions.map((q, qIdx) => (
                          <button
                            key={qIdx}
                            onClick={() => sendMessage(q)}
                            className="text-left text-xs text-[#00D4FF] hover:text-cyan-300 hover:underline flex items-center space-x-1 cursor-pointer"
                          >
                            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span className="truncate">{q}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {loading && (
            <div className="flex space-x-3">
              <div className="h-8 w-8 rounded-full border bg-slate-900 border-slate-800 text-[#00D4FF] flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-slate-900/60 border border-slate-850 px-4 py-3 rounded-2xl text-xs text-slate-400 animate-pulse flex items-center space-x-2">
                <div className="h-2 w-2 bg-[#00D4FF] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="h-2 w-2 bg-[#00D4FF] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="h-2 w-2 bg-[#00D4FF] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                <span className="pl-1.5 text-[9px] uppercase font-bold text-slate-550">Routing Query via LangGraph...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
 
        {/* Input box */}
        <form onSubmit={handleFormSubmit} className="p-4 border-t border-slate-800/40 bg-slate-900/10 flex space-x-3">
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={loading}
            placeholder="Type query or tap microphone to speak..."
            className="flex-1 bg-slate-950/50 border border-slate-800/80 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-[#00D4FF] placeholder-slate-600 transition-colors disabled:opacity-50"
          />
          <button
            type="button"
            onClick={toggleSpeechRecognition}
            className={`h-11 w-11 shrink-0 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              isListening 
                ? "bg-[#FF5C5C]/15 border-[#FF5C5C] text-[#FF5C5C] animate-pulse" 
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
            title="Speech to Text"
          >
            {isListening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
          </button>
          <button
            type="submit"
            disabled={loading || !inputVal.trim()}
            className="h-11 w-11 shrink-0 rounded-xl bg-[#00D4FF] hover:bg-cyan-400 text-[#0B1020] flex items-center justify-center shadow-lg shadow-cyan-500/15 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </form>
      </div>
 
      {/* Side Panel: Cited Snippet Inspector */}
      <div className="glass-panel border border-slate-800/40 rounded-3xl p-6 flex flex-col h-full overflow-hidden bg-[#151C34]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800/40 pb-3 mb-4 flex items-center space-x-2">
          <Layers className="h-4 w-4 text-[#00D4FF]" />
          <span>Confidence & Citations</span>
        </h3>
        
        <div className="space-y-6 flex-1 overflow-y-auto">
          {/* Radial Confidence Gauge */}
          {selectedConfidence !== null ? (
            <div className="flex justify-center border-b border-slate-800/20 pb-4">
              <CircularGauge score={selectedConfidence} />
            </div>
          ) : (
            <div className="flex justify-center border-b border-slate-800/20 pb-4 opacity-40">
              <CircularGauge score={0} />
            </div>
          )}
 
          <div>
            <span className="text-[10px] text-slate-500 font-bold uppercase block">Source Documents</span>
            {selectedDocs.length > 0 ? (
              <div className="space-y-2 mt-2">
                {selectedDocs.map((doc, idx) => (
                  <div key={idx} className="p-3 bg-[#0B1020] border border-slate-850 rounded-xl flex items-center space-x-2 text-xs">
                    <FileText className="h-4 w-4 text-[#00D4FF] flex-shrink-0" />
                    <span className="break-all font-semibold text-slate-350">{doc}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 mt-2 font-medium">Select a bot response block to inspect source procedures.</p>
            )}
          </div>
        </div>
      </div>
 
    </div>
  );
}
