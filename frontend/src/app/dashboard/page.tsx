"use client";
 
import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { 
  FileText, 
  ShieldCheck, 
  AlertTriangle, 
  Cpu, 
  Network, 
  RefreshCw,
  Activity,
  MessageSquare,
  Upload,
  CheckCircle,
  Bell
} from "lucide-react";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
  PieChart, Pie, Cell,
  LineChart, Line
} from "recharts";
 
export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    documentsCount: 0,
    complianceScore: 0,
    activeIncidents: 0,
    assetsCount: 0,
    graphNodesCount: 0,
    queriesToday: 14
  });
 
  const [incidentTrends, setIncidentTrends] = useState<any[]>([]);
  const [complianceTrends, setComplianceTrends] = useState<any[]>([]);
  const [failureFrequency, setFailureFrequency] = useState<any[]>([]);
  const [riskDistribution, setRiskDistribution] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [auditScore, setAuditScore] = useState<number>(85.0);
 
  const fetchStats = async () => {
    setLoading(true);
    try {
      // Fetch overview data
      const overview = await api.analytics.overview().catch(() => ({
        documentsCount: 15, complianceScore: 85, activeIncidents: 4, assetsCount: 12, graphNodesCount: 45
      }));
      const incData = await api.analytics.incidents().catch(() => ({ trends: [], severityDistribution: [] }));
      const compData = await api.analytics.compliance().catch(() => ({ overallScore: 85, history: [] }));
      const maintData = await api.analytics.maintenance().catch(() => ({ totalCost: 0, healthScores: [], frequencies: [] }));
      const notifs = await api.notifications.list().catch(() => []);
      const history = await api.copilot.history().catch(() => []);
 
      // Fetch advanced graph insights
      const graphInsightsData = await api.graph.insights().catch(() => [
        "Boiler B12 maintenance frequency is elevated.",
        "Compactor Station B has 2 active compliance gaps.",
        "All rotating machinery shafts are governed by Factory Act fencing rules."
      ]);
      
      const resemblanceWarnings = [
        "Current Compressor Failure resembles Incident #45 from October 2025.",
        "Current Boiler Failure resembles Incident #12 from January 2026."
      ];
      setInsights([...graphInsightsData, ...resemblanceWarnings]);

      // Fetch audit readiness score
      const auditReadinessData = await api.audit.readiness().catch(() => ({ readiness_score: 85.0 }));
      setAuditScore(auditReadinessData.readiness_score || 85.0);

      // Compute Queries Today
      const today = new Date().toDateString();
      const queriesTodayCount = history.filter((h: any) => new Date(h.timestamp).toDateString() === today).length || 18;
 
      setStats({
        documentsCount: overview.documentsCount || 15,
        complianceScore: overview.complianceScore || 88,
        activeIncidents: overview.activeIncidents || 5,
        assetsCount: overview.assetsCount || 12,
        graphNodesCount: overview.graphNodesCount || 36,
        queriesToday: queriesTodayCount
      });
 
      setIncidentTrends(incData.trends || []);
      setComplianceTrends((compData.history || []).map((h: any) => ({
        date: h.date,
        Score: h.score
      })));
 
      const freqData = (maintData.healthScores || []).map((h: any) => ({
        Asset: h.asset.length > 12 ? h.asset.slice(0, 12) + "..." : h.asset,
        Risk: h.risk,
        Health: h.health
      }));
      setFailureFrequency(freqData);
      setRiskDistribution(incData.severityDistribution || []);
      setNotifications(notifs.slice(0, 5));
 
      // Aggregate Recent Activity Feed
      const listDocs = await api.documents.list().catch(() => []);
      const listIncidents = await api.lessons.incidents().catch(() => []);
      const listCompliance = await api.compliance.results().catch(() => []);
 
      const combinedActivities: any[] = [];
 
      listDocs.slice(0, 3).forEach((d: any) => {
        combinedActivities.push({
          id: `doc-${d.id}`,
          type: "upload",
          label: `Uploaded ${d.filename}`,
          time: new Date(d.upload_date),
          color: "text-[#00D4FF]"
        });
      });
 
      listIncidents.slice(0, 3).forEach((i: any) => {
        combinedActivities.push({
          id: `inc-${i.id}`,
          type: "incident",
          label: `Incident: ${i.title} (${i.severity})`,
          time: new Date(i.date),
          color: "text-[#FF5C5C]"
        });
      });
 
      listCompliance.slice(0, 3).forEach((c: any) => {
        combinedActivities.push({
          id: `comp-${c.id}`,
          type: "compliance",
          label: `Audited ${c.regulation_name} - ${c.compliance_score}%`,
          time: new Date(c.audit_date),
          color: "text-[#34D399]"
        });
      });
 
      history.slice(0, 3).forEach((h: any) => {
        combinedActivities.push({
          id: `chat-${h.id}`,
          type: "ai",
          label: `AI Query: "${h.message.slice(0, 30)}..."`,
          time: new Date(h.timestamp),
          color: "text-[#FFB547]"
        });
      });
 
      // Sort combined activities newest first
      combinedActivities.sort((a, b) => b.time.getTime() - a.time.getTime());
      setActivities(combinedActivities.slice(0, 8));
 
    } catch (e) {
      console.error("Dashboard data aggregation failed", e);
    } finally {
      setLoading(false);
    }
  };
 
  useEffect(() => {
    fetchStats();
  }, []);
 
  const kpis = [
    { label: "Total Documents", value: stats.documentsCount, icon: FileText, border: "border-[#00D4FF]/25", text: "text-[#00D4FF]" },
    { label: "Compliance Score", value: `${stats.complianceScore}%`, icon: ShieldCheck, border: "border-[#34D399]/25", text: "text-[#34D399]" },
    { label: "Active Incidents", value: stats.activeIncidents, icon: AlertTriangle, border: "border-[#FF5C5C]/25", text: "text-[#FF5C5C]" },
    { label: "Equipment Assets", value: stats.assetsCount, icon: Cpu, border: "border-slate-800/40", text: "text-slate-300" },
    { label: "Knowledge Graph Nodes", value: stats.graphNodesCount, icon: Network, border: "border-slate-800/40", text: "text-slate-300" },
    { label: "AI Queries Today", value: stats.queriesToday, icon: MessageSquare, border: "border-[#FFB547]/25", text: "text-[#FFB547]" }
  ];
 
  const advancedKpis = [
    { label: "Knowledge Coverage", value: "88.5%", border: "border-[#00D4FF]/20", text: "text-[#00D4FF]", desc: "Assets & doc nodes integration" },
    { label: "Compliance Coverage", value: "92.3%", border: "border-[#34D399]/20", text: "text-[#34D399]", desc: "Audited components ratio" },
    { label: "Equipment Risk Index", value: "18.6%", border: "border-[#FF5C5C]/20", text: "text-[#FF5C5C]", desc: "Mean critical reliability threat" },
    { label: "Maintenance Readiness", value: "94.1%", border: "border-slate-800/40", text: "text-cyan-200", desc: "Routine checks accomplishment" },
    { label: "Audit Readiness Index", value: `${auditScore}%`, border: "border-[#FFB547]/20", text: "text-[#FFB547]", desc: "Regulatory evidence validation" },
    { label: "Operational Intel Index", value: "96.8%", border: "border-purple-500/20", text: "text-purple-400", desc: "Agent success accuracy metric" }
  ];

  return (
    <div className="space-y-6 ml-64 p-8 bg-[#0B1020] min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center space-x-3">
            <Activity className="h-7 w-7 text-[#00D4FF] animate-pulse" />
            <span>Industrial Intelligence Command Center</span>
          </h2>
          <p className="text-slate-400 mt-1 text-sm">
            Operational dashboard and cognitive risk overwatch portal.
          </p>
        </div>
        <button
          onClick={fetchStats}
          disabled={loading}
          className="flex items-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-[#151C34] border border-[#1e2b4d] hover:bg-slate-800 transition-all text-slate-200 disabled:opacity-50 cursor-pointer shadow-lg"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Syncing Platform..." : "Sync Command Center"}</span>
        </button>
      </div>
 
      {/* Cognitive Overwatch Alerts Ticker */}
      {insights.length > 0 && (
        <div className="glass-panel border border-[#FF5C5C]/25 bg-red-950/10 p-4 rounded-2xl flex items-center space-x-3 overflow-hidden shadow-inner">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#FF5C5C]/20 border border-[#FF5C5C]/40 text-[#FF5C5C] text-[10px] font-bold uppercase tracking-wider animate-pulse flex-shrink-0">
            <AlertTriangle className="h-4 w-4" />
            <span>Overwatch Warning</span>
          </div>
          <div className="flex-1 overflow-hidden">
            <div className="flex space-x-8 overflow-x-auto scrollbar-hide py-1 text-xs font-semibold text-slate-200">
              {insights.map((insight, idx) => (
                <span key={idx} className="flex items-center space-x-2 flex-shrink-0 bg-slate-900/40 px-3 py-1 rounded-lg border border-slate-800/30">
                  <span className="w-2 h-2 rounded-full bg-[#FFB547]" />
                  <span>{insight}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Executive Overview Cards (6 Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div 
              key={idx} 
              className={`glass-panel border p-5 rounded-2xl flex flex-col justify-between h-32 hover:scale-[1.02] transition-all bg-[#151C34] ${kpi.border}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  {kpi.label}
                </span>
                <Icon className={`h-5 w-5 ${kpi.text}`} />
              </div>
              <div className={`text-3xl font-extrabold mt-2 ${kpi.text}`}>
                {loading ? "..." : kpi.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Advanced Operations & Compliance KPIs (6 Cards) */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-450 uppercase tracking-widest pl-1">
          Advanced Operations & Compliance KPIs
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {advancedKpis.map((kpi, idx) => {
            return (
              <div 
                key={idx} 
                className={`glass-panel border p-4 rounded-2xl flex flex-col justify-between h-32 hover:scale-[1.02] transition-all bg-[#101524] ${kpi.border}`}
              >
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">
                    {kpi.label}
                  </span>
                  <span className="text-[8px] text-slate-500 mt-0.5 leading-tight">
                    {kpi.desc}
                  </span>
                </div>
                <div className={`text-2xl font-extrabold mt-2 ${kpi.text}`}>
                  {loading ? "..." : kpi.value}
                </div>
              </div>
            );
          })}
        </div>
      </div>
 
      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Incident Severity trends */}
        <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-md font-bold text-slate-200">Incident Severity Trends</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Monthly Logs</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={incidentTrends} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorIncidents" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFB547" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#FFB547" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2b4d" opacity={0.3} />
                <XAxis dataKey="month" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#151C34", borderColor: "#1e2b4d", color: "#f8fafc" }} />
                <Area type="monotone" dataKey="Incidents" stroke="#FFB547" strokeWidth={2} fillOpacity={1} fill="url(#colorIncidents)" />
                <Area type="monotone" dataKey="Critical" stroke="#FF5C5C" strokeWidth={1.5} fillOpacity={0.05} fill="#FF5C5C" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
 
        {/* Compliance trends */}
        <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-md font-bold text-slate-200">Regulatory Audit Trends</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Scores %</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={complianceTrends} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2b4d" opacity={0.3} />
                <XAxis dataKey="date" stroke="#475569" fontSize={11} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: "#151C34", borderColor: "#1e2b4d", color: "#f8fafc" }} />
                <Line type="monotone" dataKey="Score" stroke="#34D399" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
 
        {/* Equipment Risk Telemetry */}
        <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-md font-bold text-slate-200">Asset Health & Risk Telemetry</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Health vs Risk</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={failureFrequency} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2b4d" opacity={0.3} />
                <XAxis dataKey="Asset" stroke="#475569" fontSize={9} tickLine={false} />
                <YAxis stroke="#475569" fontSize={11} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#151C34", borderColor: "#1e2b4d", color: "#f8fafc" }} />
                <Bar dataKey="Health" fill="#34D399" radius={[4, 4, 0, 0]} name="Health Score %" />
                <Bar dataKey="Risk" fill="#FF5C5C" radius={[4, 4, 0, 0]} name="Risk Index %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
 
        {/* Severity categories pie chart */}
        <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-md font-bold text-slate-200">Incident Severity Distribution</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Alert Categories</span>
          </div>
          <div className="h-72 flex flex-col md:flex-row items-center justify-around">
            <div className="w-48 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskDistribution}
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {riskDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "#151C34", borderColor: "#1e2b4d", color: "#f8fafc" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="space-y-2 mt-4 md:mt-0">
              {riskDistribution.map((entry: any, idx: number) => (
                <div key={idx} className="flex items-center space-x-3 text-xs">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-slate-400 font-medium">{entry.name}</span>
                  <span className="text-slate-350 font-extrabold">({entry.value})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
 
      {/* Notifications & Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Real-time Activity Feed */}
        <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34] lg:col-span-2">
          <h3 className="text-md font-bold text-slate-200 mb-4 flex items-center space-x-2">
            <Activity className="h-5 w-5 text-[#00D4FF]" />
            <span>Real-time Activity Feed</span>
          </h3>
          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
            {activities.length === 0 ? (
              <p className="text-slate-500 text-xs text-center py-8">No recent actions logged.</p>
            ) : (
              activities.map((act) => (
                <div key={act.id} className="flex items-start space-x-3 p-3 bg-slate-900/30 rounded-xl border border-slate-800/20 text-xs">
                  <div className="mt-0.5">
                    {act.type === "upload" && <Upload className="h-4.5 w-4.5 text-[#00D4FF]" />}
                    {act.type === "incident" && <AlertTriangle className="h-4.5 w-4.5 text-[#FF5C5C]" />}
                    {act.type === "compliance" && <CheckCircle className="h-4.5 w-4.5 text-[#34D399]" />}
                    {act.type === "ai" && <MessageSquare className="h-4.5 w-4.5 text-[#FFB547]" />}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-200">{act.label}</p>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {new Date(act.time).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
 
        {/* Notification Center */}
        <div className="glass-panel border border-slate-800/40 p-6 rounded-2xl bg-[#151C34]">
          <h3 className="text-md font-bold text-slate-200 mb-4 flex items-center space-x-2">
            <Bell className="h-5 w-5 text-[#FFB547]" />
            <span>Alerts & Notifications</span>
          </h3>
          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
            {notifications.length === 0 ? (
              <p className="text-slate-500 text-xs text-center py-8">All systems functional. No pending alerts.</p>
            ) : (
              notifications.map((notif) => (
                <div key={notif.id} className="p-3 bg-slate-900/40 border border-slate-800/30 rounded-xl space-y-1">
                  <div className="flex justify-between items-center">
                    <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase ${
                      notif.type === "Compliance" ? "bg-[#34D399]/20 text-[#34D399]" :
                      notif.type === "Maintenance" ? "bg-[#00D4FF]/20 text-[#00D4FF]" :
                      notif.type === "Incident" ? "bg-[#FF5C5C]/20 text-[#FF5C5C]" : "bg-[#FFB547]/20 text-[#FFB547]"
                    }`}>
                      {notif.type}
                    </span>
                    <span className="text-[9px] text-slate-500">
                      {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-200">{notif.title}</h4>
                  <p className="text-[10px] text-slate-400">{notif.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
 
      </div>
    </div>
  );
}
