/**
 * Type stub for the submit endpoint.
 * The frontend client.ts uses RequestType<typeof submit> and ResponseType<typeof submit>
 * to infer the request/response shapes.
 */
import type { ClinicalNote, HumanCoding } from "./types";

export interface SubmitRequest {
  clinicalNote: ClinicalNote;
  humanCoding: HumanCoding;
}

export interface SubmitResponse {
  auditId: string;
}

export async function submit(req: SubmitRequest): Promise<SubmitResponse> {
  throw new Error("stub");
}
