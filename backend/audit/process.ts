/**
 * Type stub for the process endpoint.
 */
import type { AuditResult } from "./types";

export async function process(params: { auditId: string }): Promise<AuditResult> {
  throw new Error("stub");
}
