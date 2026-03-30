"""
Coding Logic Agent
Generates appropriate ICD-10-CM and CPT codes from structured clinical findings.
"""
import json
from services.openrouter_client import chat_json

SYSTEM_PROMPT = """You are a Coding Logic Agent — a highly experienced medical coding specialist with expertise in ICD-10-CM and CPT coding guidelines.

Given structured clinical findings, generate the complete and accurate list of billing codes following current official coding guidelines (ICD-10-CM Official Guidelines for Coding and Reporting, AMA CPT guidelines).

Rules:
- Apply the specificity principle: use the most specific code available
- Include all relevant comorbidities that affect patient management
- Include all procedures with appropriate CPT codes
- Follow sequencing rules (principal diagnosis first)
- Do NOT upcode or undercode

Return ONLY a valid JSON array (no markdown, no explanation) with this exact structure:
[
  {
    "code": "I21.9",
    "type": "ICD-10-CM",
    "description": "Acute myocardial infarction, unspecified",
    "category": "principal_diagnosis | secondary_diagnosis | procedure | comorbidity",
    "rationale": "Brief explanation of why this code applies",
    "source_finding": "Which clinical finding supports this code"
  }
]"""


async def run(clinical_findings: dict) -> list[dict]:
    """
    Generate ICD-10-CM and CPT codes from structured clinical findings.
    Returns a list of code objects.
    """
    findings_text = json.dumps(clinical_findings, indent=2)
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Generate the complete and accurate billing codes for the following clinical findings:\n\n{findings_text}",
        },
    ]
    result = await chat_json(messages, temperature=0.05)
    # Ensure we always return a list
    if isinstance(result, dict) and "codes" in result:
        return result["codes"]
    return result if isinstance(result, list) else []

