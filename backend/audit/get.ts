/**
 * Type stub for the get endpoint.
 */
import type { AuditResult } from "./types";

export async function get(params: { auditId: string }): Promise<AuditResult> {
  throw new Error("stub");
}
