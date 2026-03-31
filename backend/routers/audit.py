"""
Audit Router — FastAPI endpoints matching the frontend API contract.

Endpoints:
  POST /audit/submit        — Submit a clinical note + human coding
  GET  /audit/list           — List all audit summaries
  GET  /audit/{audit_id}     — Get full audit detail
  POST /audit/process/{id}   — Run the 3-agent AI pipeline
"""
import uuid
import traceback
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel, Field

import agents.clinical_reader as clinical_reader
import agents.coding_logic as coding_logic
import agents.auditor as auditor_agent
from services.database import insert_audit, get_audit, list_audits, update_audit
from services.document_processor import extract_text, preprocess_text, SUPPORTED_EXTENSIONS

router = APIRouter(prefix="/audit")


# ─── Pydantic models (camelCase via aliases to match frontend types) ────────

class ClinicalNote(BaseModel):
    id: str
    patient_id: str = Field(alias="patientId")
    patient_name: str = Field(alias="patientName")
    note_type: str = Field(alias="noteType")
    content: str
    submitted_at: Optional[str] = Field(None, alias="submittedAt")

    model_config = {"populate_by_name": True}

class HumanCoding(BaseModel):
    diagnosis_code: str = Field(alias="diagnosisCode")
    procedure_code: str = Field(alias="procedureCode")
    description: str = ""

    model_config = {"populate_by_name": True}

class SubmitRequest(BaseModel):
    clinical_note: ClinicalNote = Field(alias="clinicalNote")
    human_coding: HumanCoding = Field(alias="humanCoding")

    model_config = {"populate_by_name": True}


# ─── POST /audit/submit ────────────────────────────────────────────────────

@router.post("/submit")
async def submit_audit(req: SubmitRequest):
    """Submits a clinical note with human coding for AI audit processing."""
    audit_id = f"AUD-{uuid.uuid4().hex[:8].upper()}"
    now = datetime.now(timezone.utc).isoformat()

    record = {
        "id": audit_id,
        "patientName": req.clinical_note.patient_name,
        "patientId": req.clinical_note.patient_id,
        "noteType": req.clinical_note.note_type,
        "clinicalNoteContent": req.clinical_note.content,
        "status": "pending",
        "complianceScore": 0,
        "humanCoding": {
            "diagnosisCode": req.human_coding.diagnosis_code,
            "procedureCode": req.human_coding.procedure_code,
            "description": req.human_coding.description,
        },
        "aiSuggestions": [],
        "discrepancies": [],
        "overallRecommendation": "",
        "estimatedRevenueImpact": None,
        "processedAt": None,
        "submittedAt": now,
    }
    insert_audit(record)
    return {"auditId": audit_id}

# ─── POST /audit/upload ────────────────────────────────────────────────────

@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    """
    Upload a medical document (PDF, DOCX, or image) and extract the clinical note text.
    Returns the preprocessed text content for the form.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    # Validate file extension
    from pathlib import Path as _Path
    ext = _Path(file.filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {ext}. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
        )

    # Read file bytes
    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty file")

    # Max file size: 20MB
    if len(file_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 20MB)")

    try:
        print(f"[Upload] Processing {file.filename} ({len(file_bytes)} bytes, type: {ext})...")
        raw_text = extract_text(file_bytes, file.filename)
        print(f"[Upload] Extracted {len(raw_text)} chars of raw text.")

        cleaned_text = preprocess_text(raw_text)
        print(f"[Upload] Preprocessed to {len(cleaned_text)} chars.")

        if not cleaned_text:
            raise HTTPException(status_code=422, detail="Could not extract any text from the file.")

        return {
            "extractedText": cleaned_text,
            "rawLength": len(raw_text),
            "cleanedLength": len(cleaned_text),
            "filename": file.filename,
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to process document: {str(e)}")


# ─── GET /audit/list ───────────────────────────────────────────────────────

@router.get("/list")
async def list_audits_endpoint():
    """Returns a summary list of all submitted audits ordered by submission date."""
    all_audits = list_audits()
    summaries = []
    for rec in all_audits:
        summaries.append({
            "id": rec["id"],
            "patientName": rec["patientName"],
            "patientId": rec["patientId"],
            "noteType": rec["noteType"],
            "status": rec["status"],
            "complianceScore": rec["complianceScore"] if rec["status"] in ("completed", "flagged") else None,
            "discrepancyCount": len(rec["discrepancies"]),
            "estimatedRevenueImpact": rec["estimatedRevenueImpact"],
            "submittedAt": rec["submittedAt"],
        })
    return {"audits": summaries}


# ─── GET /audit/{audit_id} ─────────────────────────────────────────────────

@router.get("/{audit_id}")
async def get_audit_endpoint(audit_id: str):
    """Retrieves the full audit result for a given audit ID."""
    rec = get_audit(audit_id)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Audit {audit_id} not found")
    return _build_result(rec)


# ─── Background processing queue ───────────────────────────────────────────

import asyncio

_process_queue: asyncio.Queue | None = None
_worker_task: asyncio.Task | None = None


def _get_queue() -> asyncio.Queue:
    """Lazily create the processing queue."""
    global _process_queue
    if _process_queue is None:
        _process_queue = asyncio.Queue()
    return _process_queue


def _ensure_worker():
    """Ensure the background worker task is running."""
    global _worker_task
    if _worker_task is None or _worker_task.done():
        _worker_task = asyncio.create_task(_process_worker())


async def _process_worker():
    """Background worker — processes one audit at a time from the queue."""
    queue = _get_queue()
    while True:
        audit_id = await queue.get()
        try:
            await _run_pipeline(audit_id)
        except Exception:
            traceback.print_exc()
        finally:
            queue.task_done()


async def _run_pipeline(audit_id: str):
    """Execute the 3-agent AI pipeline for a single audit."""
    rec = get_audit(audit_id)
    if not rec:
        print(f"[{audit_id}] Audit not found, skipping.")
        return

    try:
        clinical_note_text = rec["clinicalNoteContent"]
        human_dx = rec["humanCoding"]["diagnosisCode"]
        human_cpt = rec["humanCoding"]["procedureCode"]

        # ── Agent 1: Clinical Reader ──
        print(f"[{audit_id}] Running Clinical Reader agent...")
        findings = await clinical_reader.run(clinical_note_text)
        print(f"[{audit_id}] Clinical Reader complete.")

        # ── Agent 2: Coding Logic ──
        print(f"[{audit_id}] Running Coding Logic agent...")
        ai_codes = await coding_logic.run(findings)
        print(f"[{audit_id}] Coding Logic complete. Generated {len(ai_codes) if isinstance(ai_codes, list) else 0} codes.")

        # ── Agent 3: Auditor ──
        print(f"[{audit_id}] Running Auditor agent...")
        human_codes_for_auditor = [
            {"code": human_dx, "description": f"ICD-10: {human_dx}"},
            {"code": human_cpt, "description": f"CPT: {human_cpt}"},
        ]
        audit_report = await auditor_agent.run(clinical_note_text, ai_codes, human_codes_for_auditor)
        print(f"[{audit_id}] Auditor complete.")

        # ── Transform raw AI output → frontend shapes ──
        ai_suggestions = _transform_ai_suggestions(ai_codes)
        discrepancies = _transform_discrepancies(audit_report, human_dx, human_cpt)
        compliance_score = audit_report.get("overall_accuracy", 75)
        revenue_impact = _format_revenue_impact(audit_report)
        recommendation = audit_report.get("audit_summary", "")

        now = datetime.now(timezone.utc).isoformat()
        status = "flagged" if len(discrepancies) > 0 else "completed"

        update_audit(audit_id, {
            "aiSuggestions": ai_suggestions,
            "discrepancies": discrepancies,
            "complianceScore": compliance_score,
            "estimatedRevenueImpact": revenue_impact,
            "overallRecommendation": recommendation,
            "status": status,
            "processedAt": now,
        })
        print(f"[{audit_id}] ✅ Processing complete — status: {status}")

    except Exception as e:
        traceback.print_exc()
        update_audit(audit_id, {"status": "pending"})
        print(f"[{audit_id}] ❌ Processing failed: {e}")


# ─── POST /audit/process/{audit_id} ────────────────────────────────────────

@router.post("/process/{audit_id}")
async def process_audit(audit_id: str):
    """Queues the audit for background AI processing and returns immediately."""
    rec = get_audit(audit_id)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Audit {audit_id} not found")

    if rec["status"] == "processing":
        # Already in queue / processing — just return current state
        return _build_result(rec)

    update_audit(audit_id, {"status": "processing"})

    # Add to background queue (processed one at a time)
    queue = _get_queue()
    await queue.put(audit_id)
    _ensure_worker()

    # Return immediately with "processing" status
    rec = get_audit(audit_id)
    return _build_result(rec)



# ─── Helpers ────────────────────────────────────────────────────────────────

def _build_result(rec: dict) -> dict:
    """Build the AuditResult shape the frontend expects."""
    return {
        "id": rec["id"],
        "patientName": rec["patientName"],
        "patientId": rec["patientId"],
        "noteType": rec["noteType"],
        "status": rec["status"],
        "complianceScore": rec["complianceScore"],
        "humanCoding": rec["humanCoding"],
        "aiSuggestions": rec["aiSuggestions"],
        "discrepancies": rec["discrepancies"],
        "overallRecommendation": rec["overallRecommendation"],
        "estimatedRevenueImpact": rec["estimatedRevenueImpact"],
        "processedAt": rec["processedAt"],
    }


def _transform_ai_suggestions(ai_codes: list[dict]) -> list[dict]:
    """Transform raw coding logic output into the AISuggestion shape."""
    suggestions = []
    for code_obj in ai_codes:
        suggestions.append({
            "code": code_obj.get("code", ""),
            "type": code_obj.get("type", code_obj.get("category", "ICD-10")),
            "description": code_obj.get("description", ""),
            "confidence": 0.92 if code_obj.get("category") == "principal_diagnosis" else 0.85,
            "supportingText": code_obj.get("source_finding", ""),
            "justification": code_obj.get("rationale", ""),
        })
    return suggestions


def _transform_discrepancies(audit_report: dict, human_dx: str, human_cpt: str) -> list[dict]:
    """Transform raw auditor report discrepancies into the Discrepancy shape."""
    raw_discs = audit_report.get("discrepancies", [])
    result = []

    type_mapping = {
        "MISSING": "missed_comorbidity",
        "UPCODED": "upcoded",
        "INCORRECT": "incorrect_code",
        "EXTRA": "undercoded",
    }
    severity_mapping = {
        "HIGH": "high",
        "MEDIUM": "medium",
        "LOW": "low",
    }

    for d in raw_discs:
        raw_type = d.get("type", "INCORRECT").upper()
        raw_severity = d.get("severity", "MEDIUM").upper()

        result.append({
            "type": type_mapping.get(raw_type, "incorrect_code"),
            "severity": severity_mapping.get(raw_severity, "medium"),
            "description": d.get("explanation", "Discrepancy detected"),
            "humanCode": d.get("human_code", human_dx) or human_dx,
            "aiSuggestedCode": d.get("ai_code", ""),
            "financialImpact": d.get("financial_impact", "Under review"),
            "supportingText": d.get("evidence_text", ""),
            "auditDefense": d.get("explanation", "Review the clinical documentation for coding accuracy."),
        })
    return result


def _format_revenue_impact(audit_report: dict) -> str:
    """Format revenue impact string from the audit report."""
    impact = audit_report.get("revenue_impact", "neutral")
    estimate = audit_report.get("revenue_impact_estimate", "")
    if impact == "positive":
        return f"+{estimate}" if estimate else "+$0"
    elif impact == "negative":
        return f"-{estimate}" if estimate else "-$0"
    return "$0"
