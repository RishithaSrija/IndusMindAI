const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

// Fetch token utility helper
function getAuthHeaders(): HeadersInit {
  const token = typeof window !== 'undefined' ? localStorage.getItem("token") : null;
  return token ? { "Authorization": `Bearer ${token}` } : {};
}

export async function request(path: string, options: RequestInit = {}): Promise<any> {
  const url = `${BASE_URL}${path}`;
  const headers = {
    ...getAuthHeaders(),
    ...((options.body instanceof FormData) ? {} : { "Content-Type": "application/json" }),
    ...options.headers,
  };

  const response = await fetch(url, { ...options, headers });
  
  if (response.status === 204) {
    return null;
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({ detail: "Unknown server error." }));
    throw new Error(errData.detail || `Server returned error status ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Authentication
  auth: {
    login: (body: any) => request("/auth/login", { method: "POST", body: JSON.stringify(body) }),
    register: (body: any) => request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
    me: () => request("/auth/me"),
  },

  // Document Library & Ingestion
  documents: {
    upload: (formData: FormData) => request("/documents/upload", { method: "POST", body: formData }),
    list: () => request("/documents/library"),
    get: (id: number) => request(`/documents/${id}`),
    delete: (id: number) => request(`/documents/${id}`, { method: "DELETE" }),
  },

  // AI Expert Copilot
  copilot: {
    query: (message: string) => request("/chat", { method: "POST", body: JSON.stringify({ message }) }),
    orchestrate: (message: string) => request("/chat/orchestrate", { method: "POST", body: JSON.stringify({ message }) }),
    history: () => request("/chat/history"),
    clearHistory: () => request("/chat/history", { method: "DELETE" }),
  },

  // Quality & Compliance
  compliance: {
    results: () => request("/compliance/results"),
    audits: () => request("/compliance/audits"),
    createAudit: (body: any) => request("/compliance/audits", { method: "POST", body: JSON.stringify(body) }),
    auditDoc: (docId: number) => request(`/compliance/audit-document/${docId}`, { method: "POST" }),
  },

  // Maintenance & RCA
  maintenance: {
    records: () => request("/maintenance/records"),
    createRecord: (body: any) => request("/maintenance/records", { method: "POST", body: JSON.stringify(body) }),
    rca: (body: any) => request("/maintenance/rca", { method: "POST", body: JSON.stringify(body) }),
    assets: () => request("/maintenance/assets"),
  },

  // Lessons Learned
  lessons: {
    incidents: () => request("/lessons/incidents"),
    createIncident: (body: any) => request("/lessons/incidents", { method: "POST", body: JSON.stringify(body) }),
    analysis: () => request("/lessons/analysis"),
  },

  // Knowledge Graph
  graph: {
    data: () => request("/graph/data"),
    query: (query: string) => request(`/graph/query?query=${encodeURIComponent(query)}`),
    insights: () => request("/graph/insights"),
    impact: (entityId: number) => request(`/graph/impact?entity_id=${entityId}`),
    dependencies: (entityId: number) => request(`/graph/dependencies?entity_id=${entityId}`),
    path: (start: string, target: string) => request(`/graph/path?start=${encodeURIComponent(start)}&target=${encodeURIComponent(target)}`),
  },

  // Executive Analytics
  analytics: {
    overview: () => request("/analytics/overview"),
    incidents: () => request("/analytics/incidents"),
    compliance: () => request("/analytics/compliance"),
    maintenance: () => request("/analytics/maintenance"),
    advanced: () => request("/analytics/advanced"),
  },

  // Search
  search: (params: { query: string; mode?: string; entityType?: string; docType?: string; severity?: string }) => {
    let path = `/search?query=${encodeURIComponent(params.query)}`;
    if (params.mode) path += `&mode=${params.mode}`;
    if (params.entityType) path += `&entity_type=${params.entityType}`;
    if (params.docType) path += `&doc_type=${params.docType}`;
    if (params.severity) path += `&severity=${params.severity}`;
    return request(path);
  },

  // Audit
  audit: {
    readiness: () => request("/audit/readiness"),
    exportEvidence: async (equipmentId?: number): Promise<Blob> => {
      const url = `${BASE_URL}/audit/export${equipmentId ? `?equipment_id=${equipmentId}` : ""}`;
      const response = await fetch(url, {
        headers: {
          ...getAuthHeaders()
        }
      });
      if (!response.ok) {
        throw new Error("Failed to export evidence bundle");
      }
      return response.blob();
    }
  },

  // Notifications / Alerts
  notifications: {
    list: () => request("/notifications"),
    markRead: (id: number) => request(`/notifications/${id}/read`, { method: "PUT" }),
    create: (title: string, message: string, alert_type: string) => request(`/notifications?title=${encodeURIComponent(title)}&message=${encodeURIComponent(message)}&alert_type=${encodeURIComponent(alert_type)}`, { method: "POST" }),
  },

  // Reports
  reports: {
    downloadUrl: (type: string) => `${BASE_URL}/reports/download?type=${type}`,
  },

  // Settings
  settings: {
    get: () => request("/settings"),
    update: (body: any) => request("/settings", { method: "PUT", body: JSON.stringify(body) }),
  }
};
