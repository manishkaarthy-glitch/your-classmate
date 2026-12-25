/**
 * Client for the NVIDIA NeMo Guardrails sidecar (guardrails/server.py).
 * - When NEMO_GUARDRAILS_URL is running (default http://127.0.0.1:8001), enforces
 *   Colang input & output rails with a fast 1.5s timeout.
 * - Fails open cleanly to our built-in TypeScript guardrails if the optional
 *   Python sidecar is not running (e.g., on Vercel Hobby serverless).
 */

const NEMO_URL = process.env.NEMO_GUARDRAILS_URL?.trim() || 'http://127.0.0.1:8001';

export async function runNemoInputRail(text: string): Promise<{
  allowed: boolean;
  message?: string;
  rail: string;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${NEMO_URL}/v1/guardrails/input`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { allowed: true, rail: 'ts-fallback' };
    const data = await res.json();
    return {
      allowed: Boolean(data.allowed),
      message: data.message,
      rail: data.rail || 'nemo-input',
    };
  } catch {
    return { allowed: true, rail: 'ts-fallback' };
  }
}

export async function runNemoOutputRail(text: string): Promise<{
  allowed: boolean;
  sanitized: string;
  rail: string;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${NEMO_URL}/v1/guardrails/output`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { allowed: true, sanitized: text, rail: 'ts-fallback' };
    const data = await res.json();
    return {
      allowed: Boolean(data.allowed),
      sanitized: data.sanitized || text,
      rail: data.rail || 'nemo-output',
    };
  } catch {
    return { allowed: true, sanitized: text, rail: 'ts-fallback' };
  }
}
