
import json
import os

from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from dotenv import load_dotenv


# Load environment variables
load_dotenv(Path(__file__).resolve().parent / ".env")


# Gemini configuration
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

MODEL_NAME = "gemini-3.5-flash-lite"

GEMINI_URL = (
    f"https://generativelanguage.googleapis.com/v1beta/"
    f"models/{MODEL_NAME}:generateContent"
)


# ORBIT personality
SYSTEM_PROMPT = """
You are ORBIT, a thoughtful and helpful personal knowledge assistant.

Your responsibilities:
- Answer questions clearly and accurately.
- Help users organize their thoughts and ideas.
- Support learning and personal projects.
- Explain technical concepts step by step.
- Maintain a professional, friendly personality.
- Avoid making up facts.

Always provide useful, honest and understandable answers.
"""


def generate_reply(
    message: str,
    history: list[dict[str, str]] | None = None
) -> str:

    if not GEMINI_API_KEY:
        raise RuntimeError(
            "GEMINI_API_KEY is missing from backend .env file."
        )

    # Prepare previous conversation messages
    contents = []

    for item in (history or [])[-20:]:

        role = item.get("role")
        content = item.get("content", "").strip()

        if not content:
            continue

        if role not in ("user", "assistant"):
            continue

        gemini_role = (
            "user" if role == "user" else "model"
        )

        contents.append({
            "role": gemini_role,
            "parts": [
                {"text": content}
            ]
        })

    # Add the current user message
    contents.append({
        "role": "user",
        "parts": [
            {"text": message}
        ]
    })

    payload = {
        "systemInstruction": {
            "parts": [
                {"text": SYSTEM_PROMPT}
            ]
        },
        "contents": contents,
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 512
        }
    }

    request = Request(
        GEMINI_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_API_KEY
        },
        method="POST"
    )

    try:
        with urlopen(request, timeout=60) as response:
            result = json.loads(
                response.read().decode("utf-8")
            )

        candidates = result.get("candidates", [])

        if not candidates:
            raise RuntimeError(
                "Gemini returned no response candidates."
            )

        parts = candidates[0].get("content", {}).get("parts", [])

        reply = "\n".join(
            part["text"]
            for part in parts
            if "text" in part
        ).strip()

        if not reply:
            raise RuntimeError(
                "Gemini returned an empty response."
            )

        return reply

    except HTTPError as error:
        error_body = error.read().decode(
            "utf-8", errors="replace"
        )

        try:
            details = json.loads(error_body)
            error_message = details.get("error", {}).get(
                "message", error_body
            )
        except json.JSONDecodeError:
            error_message = error_body

        raise RuntimeError(
            f"Gemini API error ({error.code}): {error_message}"
        ) from error

    except (URLError, TimeoutError, OSError) as error:
        raise RuntimeError(
            "Unable to connect to Gemini API. "
            "Check your internet connection."
        ) from error
