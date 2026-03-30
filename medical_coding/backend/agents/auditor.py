"""
Auditor Agent
Compares AI-generated codes against human-entered codes and flags discrepancies
with exact supporting evidence from the clinical note.
"""
import json
from services.openrouter_client import chat_json

SYSTEM_PROMPT = """You are an expert Medical Coding Auditor Agent. Your role is to compare two sets of medical billing codes:
1. The AI-generated codes (considered the reference/correct set based on clinical evidence)
2. The human coder's submitted codes

Identify ALL discrepancies and classify each as:
- "MISSING" — Human missed a code that should have been billed (e.g., missed comorbidity, missed procedure)
- "UPCODED" — Human submitted a code at a higher specificity/severity than the clinical documentation supports
- "INCORRECT" — Human submitted a wrong code entirely
- "EXTRA" — Human submitted a code not supported by clinical documentation

For each discrepancy, you MUST provide:
- The exact sentence or phrase from the original clinical note that supports the correct coding decision
- A clear, compliance-focused explanation

Return ONLY a valid JSON object (no markdown, no explanation):
{
  "overall_accuracy": 85,
  "revenue_impact": "positive | negative | neutral",
  "revenue_impact_estimate": "brief estimate of financial impact",
  "discrepancies": [
    {
      "type": "MISSING | UPCODED | INCORRECT | EXTRA",
      "severity": "HIGH | MEDIUM | LOW",
      "ai_code": "E11.9",
      "ai_description": "Type 2 diabetes mellitus without complications",
      "human_code": null,
      "human_description": null,
      "evidence_text": "exact quote from the clinical note",
      "explanation": "This comorbidity significantly affects patient management and must be coded per ICD-10-CM guidelines Section I.C.4",
      "financial_impact": "Missed comorbidity reduces DRG weight"
    }
  ],
  "validated_codes": [
    {
      "code": "I21.9",
      "description": "Acute MI, unspecified",
      "status": "CORRECT"
    }
  ],
  "audit_summary": "Brief overall assessment of the coding quality"
}"""


async def run(clinical_note: str, ai_codes: list[dict], human_codes: list[dict]) -> dict:
    """
    Audit human-entered codes against AI-generated codes.
    Returns a full audit report with discrepancies and evidence.
    """
    payload = {
        "clinical_note": clinical_note,
        "ai_generated_codes": ai_codes,
        "human_submitted_codes": human_codes,
    }
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Perform a full audit on the following coding submission:\n\n{json.dumps(payload, indent=2)}",
        },
    ]
    result = await chat_json(messages, temperature=0.05)
    return result

