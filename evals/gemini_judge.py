import os
import time
from pathlib import Path
from dotenv import load_dotenv
from google import genai
from deepeval.models import DeepEvalBaseLLM

# Load .env.local from workspace root
load_dotenv(Path(__file__).resolve().parent.parent / ".env.local")


class GeminiEvalJudge(DeepEvalBaseLLM):
    """
    Free-tier DeepEval LLM judge powered by Gemini Flash Lite
    with automatic failover (gemini-3.5-flash-lite -> gemini-3.1-flash-lite)
    and bounded retry on transient 503/429 spikes.
    """

    def __init__(self, model_name: str = "gemini-3.5-flash-lite"):
        self.model_name = model_name
        self.fallback_models = [model_name, "gemini-3.1-flash-lite"]
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is missing in .env.local")
        self.client = genai.Client(api_key=api_key)

    def load_model(self):
        return self.client

    def generate(self, prompt: str, schema=None):
        config = {"temperature": 0.0}
        if schema is not None:
            config["response_mime_type"] = "application/json"
            config["response_schema"] = schema

        last_err = None
        for attempt in range(2):
            for m in self.fallback_models:
                try:
                    resp = self.client.models.generate_content(
                        model=m,
                        contents=prompt,
                        config=config,
                    )
                    text = (resp.text or "").strip()
                    if schema is not None:
                        return schema.model_validate_json(text)
                    return text
                except Exception as exc:
                    last_err = exc
                    time.sleep(1.5 * (attempt + 1))

        raise RuntimeError(f"All Gemini judge models failed: {last_err}")

    async def a_generate(self, prompt: str, schema=None):
        return self.generate(prompt, schema=schema)

    def get_model_name(self) -> str:
        return self.model_name
