/**
 * Shared types for the Medical Coding Audit system.
 * These are consumed by the frontend via the ~backend Vite alias.
 */

export interface AuditSummary {
  id: string;
  patientName: string;
  patientId: string;
  noteType: string;
  status: "pending" | "processing" | "completed" | "flagged";
  complianceScore: number | null;
  discrepancyCount: number;
  estimatedRevenueImpact: string | null;
  submittedAt: Date;
}

export interface Discrepancy {
  type: string;
  severity: "high" | "medium" | "low";
  description: string;
  humanCode: string;
  aiSuggestedCode: string;
  financialImpact: string;
  supportingText: string;
  auditDefense: string;
}

export interface AISuggestion {
  code: string;
  type: string;
  description: string;
  confidence: number;
  supportingText?: string;
  justification: string;
}

export interface HumanCoding {
  diagnosisCode: string;
  procedureCode: string;
  description: string;
}

export interface ClinicalNote {
  id: string;
  patientId: string;
  patientName: string;
  noteType: string;
  content: string;
  submittedAt: Date;
}

export interface AuditResult {
  id: string;
  patientName: string;
  patientId: string;
  noteType: string;
  status: "pending" | "processing" | "completed" | "flagged";
  complianceScore: number;
  humanCoding: HumanCoding;
  aiSuggestions: AISuggestion[];
  discrepancies: Discrepancy[];
  overallRecommendation: string;
  estimatedRevenueImpact: string | null;
  processedAt: Date | null;
}
