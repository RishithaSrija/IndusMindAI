"use client";
 
import React, { useState, useEffect, useCallback } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  Node,
  Edge,
  useNodesState,
  useEdgesState
} from "reactflow";
import "reactflow/dist/style.css";
import { api } from "@/services/api";
import { Network, Search, Filter, Cpu, User, ShieldCheck, AlertCircle, FileText, RefreshCw, X, HelpCircle } from "lucide-react";
 
// 1. Define custom Node Component to render styled cards
const CustomNodeComponent = ({ data }: any) => {
  const getTypeStyles = (type: string) => {
    switch (type.toLowerCase()) {
      case "equipment": return "border-[#00D4FF]/40 bg-[#00D4FF]/10 text-cyan-200";
      case "person": return "border-slate-650 bg-slate-900/40 text-slate-300";
      case "regulation": return "border-[#34D399]/40 bg-[#34D399]/10 text-emerald-250";
      case "incident": return "border-[#FF5C5C]/40 bg-[#FF5C5C]/10 text-red-250";
      case "document": return "border-[#FFB547]/40 bg-[#FFB547]/10 text-amber-250";
      default: return "border-slate-800 bg-[#151C34] text-slate-350";
    }
  };
 
  const getIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case "equipment": return <Cpu className="h-3.5 w-3.5 text-[#00D4FF]" />;
      case "person": return <User className="h-3.5 w-3.5 text-slate-400" />;
      case "regulation": return <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />;
      case "incident": return <AlertCircle className="h-3.5 w-3.5 text-[#FF5C5C]" />;
      case "document": return <FileText className="h-3.5 w-3.5 text-[#FFB547]" />;
      default: return <HelpCircle className="h-3.5 w-3.5 text-slate-500" />;
    }
  };
 
  return (
    <div className={`px-4 py-3 rounded-2xl border text-xs font-bold shadow-lg min-w-[150px] flex items-center space-x-2.5 backdrop-blur-md ${getTypeStyles(data.type)}`}>
      <Handle type="target" position={Position.Top} className="!bg-[#00D4FF] !w-2 !h-2" />
      {getIcon(data.type)}
      <div className="truncate flex-1 max-w-[130px]">{data.label}</div>
      <Handle type="source" position={Position.Bottom} className="!bg-[#00D4FF] !w-2 !h-2" />
    </div>
  );
};
 
const nodeTypes = {
  customNode: CustomNodeComponent
};
 
export default function GraphExplorerPage() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [rawNodes, setRawNodes] = useState<any[]>([]);
  const [rawEdges, setRawEdges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
 
  // Filters & Search
  const [searchVal, setSearchVal] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  
  // Selected Node inspector
  const [selectedNode, setSelectedNode] = useState<any | null>(null);
  const [nodeRelations, setNodeRelations] = useState<any[]>([]);
 
  const fetchGraph = async () => {
    setLoading(true);
    try {
      const data = await api.graph.data();
      // Ensure node types are customNode
      const formattedNodes = (data.nodes || []).map((n: any) => ({
        ...n,
        type: "customNode"
      }));
      setRawNodes(formattedNodes);
      setRawEdges(data.edges || []);
      
      setNodes(formattedNodes);
      setEdges(data.edges || []);
    } catch (e) {
      console.error("Failed to load knowledge graph data", e);
    } finally {
      setLoading(false);
    }
  };
 
  useEffect(() => {
    fetchGraph();
  }, []);
 
  // Filter implementation
  useEffect(() => {
    let filteredNodes = rawNodes;
 
    if (activeCategory !== "all") {
      filteredNodes = filteredNodes.filter(
        (n) => n.data.type?.toLowerCase() === activeCategory.toLowerCase()
      );
    }
 
    if (searchVal.trim()) {
      filteredNodes = filteredNodes.filter((n) =>
        n.data.label?.toLowerCase().includes(searchVal.toLowerCase())
      );
    }
 
    // Apply position offsets if node doesn't have position
    const positionedNodes = filteredNodes.map((n, idx) => {
      if (!n.position || (n.position.x === 0 && n.position.y === 0)) {
        return {
          ...n,
          position: { x: (idx % 4) * 220, y: Math.floor(idx / 4) * 150 + 50 }
        };
      }
      return n;
    });
 
    setNodes(positionedNodes);
 
    const nodeIds = new Set(positionedNodes.map((n) => n.id));
    const filteredEdges = rawEdges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
    );
    setEdges(filteredEdges);
  }, [searchVal, activeCategory, rawNodes, rawEdges]);
 
  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
    
    // 1. Highlight connected nodes and edges
    setNodes((nds) => nds.map((n) => {
      const isConnected = n.id === node.id || rawEdges.some(e => 
        (e.source === node.id && e.target === n.id) || (e.target === node.id && e.source === n.id)
      );
      return {
        ...n,
        style: {
          ...n.style,
          opacity: isConnected ? 1.0 : 0.25
        }
      };
    }));
 
    setEdges((eds) => eds.map((e) => {
      const isConnected = e.source === node.id || e.target === node.id;
      return {
        ...e,
        animated: isConnected,
        style: {
          ...e.style,
          stroke: isConnected ? "#00D4FF" : "#1e2b4d",
          strokeWidth: isConnected ? 3 : 1,
          opacity: isConnected ? 1.0 : 0.15
        }
      };
    }));
 
    // 2. Aggregate relationships details
    const connectedEdges = rawEdges.filter(e => e.source === node.id || e.target === node.id);
    const relationsList = connectedEdges.map(e => {
      const isSource = e.source === node.id;
      const otherNodeId = isSource ? e.target : e.source;
      const otherNode = rawNodes.find(n => n.id === otherNodeId);
      return {
        id: e.id,
        relation_type: e.label || e.type || "linked_to",
        target_name: otherNode ? otherNode.data.label : otherNodeId,
        target_type: otherNode ? otherNode.data.type : "Unknown",
        direction: isSource ? "Outgoing" : "Incoming"
      };
    });
    setNodeRelations(relationsList);
 
  }, [rawEdges, rawNodes, setNodes, setEdges]);
 
  const resetHighlight = () => {
    setSelectedNode(null);
    setNodeRelations([]);
    setNodes((nds) => nds.map((n) => ({
      ...n,
      style: { ...n.style, opacity: 1.0 }
    })));
    setEdges((eds) => eds.map((e) => ({
      ...e,
      animated: false,
      style: { ...e.style, stroke: "#1e2b4d", strokeWidth: 1, opacity: 0.8 }
    })));
  };
 
  return (
    <div className="space-y-6 h-[calc(100vh-140px)] flex flex-col ml-64 p-8 bg-[#0B1020] text-slate-100">
      {/* Header controls */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-100 flex items-center space-x-3">
            <Network className="h-7 w-7 text-[#00D4FF]" />
            <span>Operations Knowledge Graph</span>
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Map relationships between plant machinery, safety manuals, inspectors, and incidents.
          </p>
        </div>
 
        {/* Search and sync filters */}
        <div className="flex items-center space-x-3">
          <div className="relative text-xs">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              placeholder="Search nodes..."
              className="bg-[#151C34] border border-[#1e2b4d] rounded-xl py-2.5 pl-10 pr-4 text-slate-300 focus:outline-none focus:border-[#00D4FF] placeholder-slate-650 w-52 text-xs"
            />
          </div>
          <button
            onClick={fetchGraph}
            disabled={loading}
            className="p-2.5 bg-[#151C34] border border-[#1e2b4d] rounded-xl text-slate-400 hover:text-slate-200 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-4.5 w-4.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>
 
      {/* Category Pills list */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { id: "all", label: "Show All Nodes" },
          { id: "equipment", label: "Equipment" },
          { id: "person", label: "Personnel" },
          { id: "document", label: "Documents" },
          { id: "regulation", label: "Regulations" },
          { id: "incident", label: "Incidents" }
        ].map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-4 py-2 rounded-full border transition-all cursor-pointer font-bold ${
              activeCategory === cat.id
                ? "bg-[#00D4FF] border-[#00D4FF] text-[#0B1020] shadow-lg shadow-cyan-500/10"
                : "bg-[#151C34] border-[#1e2b4d] text-slate-400 hover:text-slate-200"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>
 
      {/* Graph Area and details Panel */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0">
        
        {/* ReactFlow graph workspace */}
        <div className="lg:col-span-3 glass-panel border border-slate-800/40 rounded-3xl overflow-hidden relative h-full bg-[#151C34]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            nodeTypes={nodeTypes}
            fitView
            className="bg-[#0B1020]"
          >
            <Background color="#1e2b4d" gap={20} size={1.2} style={{ opacity: 0.15 }} />
            <Controls className="!bg-[#151C34] !border-slate-800 !text-slate-300" />
            <MiniMap 
              nodeColor={(n) => {
                if (n.data?.type === "Equipment") return "#00D4FF";
                if (n.data?.type === "Person") return "#94a3b8";
                if (n.data?.type === "Regulation") return "#34D399";
                if (n.data?.type === "Incident") return "#FF5C5C";
                if (n.data?.type === "Document") return "#FFB547";
                return "#475569";
              }}
              className="!bg-[#151C34] !border-slate-800 !h-28 !w-36 rounded-xl hidden md:block" 
            />
          </ReactFlow>
          {selectedNode && (
            <button 
              onClick={resetHighlight}
              className="absolute top-4 right-4 bg-slate-900 border border-slate-850 px-3 py-1.5 rounded-xl text-[10px] text-slate-400 hover:text-slate-200 flex items-center space-x-1 cursor-pointer z-10 shadow-lg"
            >
              <X className="h-3 w-3" />
              <span>Clear Focus</span>
            </button>
          )}
        </div>
 
        {/* Selected Node details sidebar */}
        <div className="glass-panel border border-slate-800/40 rounded-3xl p-6 flex flex-col h-full overflow-hidden text-xs bg-[#151C34]">
          <div className="flex justify-between items-center border-b border-slate-800/40 pb-3 mb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Entity Information
            </h3>
            {selectedNode && (
              <button 
                onClick={resetHighlight}
                className="p-1 hover:bg-slate-850 rounded text-slate-500 hover:text-slate-350"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
 
          {selectedNode ? (
            <div className="flex-1 overflow-y-auto space-y-5 pr-1">
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Type</span>
                <span className={`inline-block px-2 py-0.5 mt-1 rounded text-[9px] font-bold border capitalize ${
                  selectedNode.data.type === "Equipment" ? "bg-[#00D4FF]/10 text-[#00D4FF] border-[#00D4FF]/30" :
                  selectedNode.data.type === "Regulation" ? "bg-[#34D399]/10 text-[#34D399] border-[#34D399]/30" :
                  selectedNode.data.type === "Incident" ? "bg-[#FF5C5C]/10 text-[#FF5C5C] border-[#FF5C5C]/30" :
                  selectedNode.data.type === "Document" ? "bg-[#FFB547]/10 text-[#FFB547] border-[#FFB547]/30" :
                  "bg-slate-800 border-slate-700 text-slate-300"
                }`}>
                  {selectedNode.data.type}
                </span>
              </div>
 
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold">Label</span>
                <h4 className="font-extrabold text-slate-100 mt-1 text-sm leading-snug">
                  {selectedNode.data.label}
                </h4>
              </div>
 
              {/* Properties Metadata */}
              <div className="space-y-2 border-t border-slate-800/20 pt-3">
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Metadata Attributes</span>
                {Object.entries(selectedNode.data.properties || {}).length > 0 ? (
                  Object.entries(selectedNode.data.properties || {}).map(([key, val]: any, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-[#0B1020] border border-slate-800/40">
                      <strong className="text-[8px] uppercase tracking-wider text-slate-500 block mb-0.5">
                        {key.replace('_', ' ')}
                      </strong>
                      <span className="text-slate-300 font-mono text-[10px] leading-relaxed block break-words font-semibold">
                        {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="italic text-slate-600">No properties recorded.</p>
                )}
              </div>
 
              {/* Connected Relationships Drawer */}
              <div className="space-y-2 border-t border-slate-800/20 pt-3">
                <span className="text-[9px] text-slate-500 uppercase font-bold block">Relationships ({nodeRelations.length})</span>
                {nodeRelations.length > 0 ? (
                  <div className="space-y-2">
                    {nodeRelations.map((rel, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#0B1020] border border-slate-800/40 space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] font-bold text-[#00D4FF] uppercase">{rel.relation_type}</span>
                          <span className="text-[8px] text-slate-500 uppercase font-extrabold">{rel.direction}</span>
                        </div>
                        <p className="text-slate-350 text-[10px] font-semibold">{rel.target_name}</p>
                        <span className="text-[8px] text-slate-500 block capitalize">{rel.target_type}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="italic text-slate-650">No active links detected.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-600 font-semibold space-y-2">
              <Network className="h-10 w-10 text-slate-700/50" />
              <p className="max-w-[180px]">Click any node inside the graph to explore properties and dependencies.</p>
            </div>
          )}
        </div>
 
      </div>
    </div>
  );
}
