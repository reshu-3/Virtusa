"""
Clinical Reader Agent
Extracts structured clinical findings from raw clinical notes.
"""
from services.openrouter_client import chat_json

SYSTEM_PROMPT = """You are a Clinical Reader Agent specialized in medical documentation analysis.
Your task is to read raw clinical notes (surgical notes, discharge summaries, progress notes) and extract structured clinical findings.

Return ONLY a valid JSON object (no markdown, no explanation) with this exact structure:
{
  "patient_summary": "brief one-sentence patient summary",
  "primary_diagnosis": "main reason for admission/visit",
  "secondary_diagnoses": ["list of comorbidities and secondary conditions"],
  "procedures_performed": ["list of procedures, surgeries, or interventions performed"],
  "medications_relevant": ["medications with coding significance"],
  "clinical_indicators": [
    {
      "finding": "specific clinical finding",
      "source_text": "exact quote from the note that supports this finding"
    }
  ]
}"""


async def run(clinical_note: str) -> dict:
    """
    Analyze a clinical note and extract structured findings.
    Returns a dict with structured clinical data.
    """
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Please analyze the following clinical note and extract all relevant findings:\n\n---\n{clinical_note}\n---",
        },
    ]
    result = await chat_json(messages, temperature=0.1)
    return result

