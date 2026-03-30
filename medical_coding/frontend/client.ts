/**
 * Lightweight API client for the FastAPI backend.
 * Replaces the Encore-generated client with direct fetch calls.
 */
import type { AuditSummary, AuditResult, ClinicalNote, HumanCoding } from "~backend/audit/types";

const BASE_URL = "http://localhost:8000";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });
  if (!resp.ok) {
    let msg = `Request failed: ${resp.status}`;
    try {
      const body = await resp.text();
      msg += `: ${body}`;
    } catch {}
    throw new Error(msg);
  }
  return resp.json() as Promise<T>;
}

const audit = {
  /** Submit a clinical note + human coding for audit */
  async submit(params: {
    clinicalNote: ClinicalNote;
    humanCoding: HumanCoding;
  }): Promise<{ auditId: string }> {
    return apiFetch<{ auditId: string }>("/audit/submit", {
      method: "POST",
      body: JSON.stringify(params),
    });
  },

  /** List all audit summaries */
  async list(): Promise<{ audits: AuditSummary[] }> {
    return apiFetch<{ audits: AuditSummary[] }>("/audit/list");
  },

  /** Get full audit result by ID */
  async get(params: { auditId: string }): Promise<AuditResult> {
    return apiFetch<AuditResult>(`/audit/${encodeURIComponent(params.auditId)}`);
  },

  /** Run AI audit pipeline on a submitted audit */
  async process(params: { auditId: string }): Promise<AuditResult> {
    return apiFetch<AuditResult>(
      `/audit/process/${encodeURIComponent(params.auditId)}`,
      { method: "POST" }
    );
  },

  /** Upload a medical document and extract clinical note text */
  async uploadDocument(file: File): Promise<{
    extractedText: string;
    rawLength: number;
    cleanedLength: number;
    filename: string;
  }> {
    const formData = new FormData();
    formData.append("file", file);
    const resp = await fetch(`${BASE_URL}/audit/upload`, {
      method: "POST",
      body: formData,
    });
    if (!resp.ok) {
      let msg = `Upload failed: ${resp.status}`;
      try {
        const body = await resp.json();
        msg = body.detail || msg;
      } catch {}
      throw new Error(msg);
    }
    return resp.json();
  },
};

const backend = { audit };
export default backend;
