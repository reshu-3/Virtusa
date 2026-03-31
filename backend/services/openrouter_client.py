import os
import json
import asyncio
import httpx
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("OPENROUTER_API_KEY")
MODEL = os.getenv("MODEL", "stepfun/step-3.5-flash:free")
BASE_URL = "https://openrouter.ai/api/v1/chat/completions"

MAX_RETRIES = 5
BASE_DELAY = 5  # seconds — initial delay before first retry


async def chat(messages: list[dict], temperature: float = 0.2) -> str:
    """Send an async chat request to OpenRouter with automatic retry on rate limits and timeouts."""
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://codeperfect-auditor.app",
        "X-Title": "CodePerfect Auditor",
    }
    payload = {
        "model": MODEL,
        "messages": messages,
        "temperature": temperature,
    }

    last_error = None

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.post(BASE_URL, headers=headers, json=payload, timeout=300.0)

                if resp.status_code == 429:
                    retry_after = resp.headers.get("retry-after")
                    if retry_after:
                        delay = int(retry_after)
                    else:
                        delay = BASE_DELAY * (2 ** (attempt - 1))  # 5s, 10s, 20s, 40s, 80s
                    print(f"  ⏳ Rate limited (429). Retrying in {delay}s (attempt {attempt}/{MAX_RETRIES})...")
                    await asyncio.sleep(delay)
                    continue

                if resp.status_code >= 500:
                    delay = BASE_DELAY * (2 ** (attempt - 1))
                    print(f"  ⚠️ Server error ({resp.status_code}). Retrying in {delay}s (attempt {attempt}/{MAX_RETRIES})...")
                    await asyncio.sleep(delay)
                    continue

                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"]

        except (httpx.ReadTimeout, httpx.ConnectTimeout, httpx.WriteTimeout) as e:
            last_error = e
            delay = BASE_DELAY * (2 ** (attempt - 1))
            print(f"  ⏱️ Timeout ({type(e).__name__}). Retrying in {delay}s (attempt {attempt}/{MAX_RETRIES})...")
            await asyncio.sleep(delay)
            continue

        except httpx.ConnectError as e:
            last_error = e
            delay = BASE_DELAY * (2 ** (attempt - 1))
            print(f"  🔌 Connection error. Retrying in {delay}s (attempt {attempt}/{MAX_RETRIES})...")
            await asyncio.sleep(delay)
            continue

    raise Exception(f"OpenRouter request failed after {MAX_RETRIES} retries. Last error: {last_error}")


async def chat_json(messages: list[dict], temperature: float = 0.1) -> dict | list:
    """Send an async chat request and parse the response as JSON."""
    raw = await chat(messages, temperature)
    # Strip markdown code fences if present
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.split("\n")
        # Remove first and last fence lines
        lines = [l for l in lines if not l.strip().startswith("```")]
        cleaned = "\n".join(lines).strip()
    
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Fallback: try to find JSON block manually if parsing fails
        import re
        match = re.search(r'(\{.*\}|\[.*\])', cleaned, re.DOTALL)
        if match:
            return json.loads(match.group(1))
        raise
