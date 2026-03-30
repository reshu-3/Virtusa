/**
 * Type stub for the list endpoint.
 */
import type { AuditSummary } from "./types";

export interface ListResponse {
  audits: AuditSummary[];
}

export async function list(): Promise<ListResponse> {
  throw new Error("stub");
}
