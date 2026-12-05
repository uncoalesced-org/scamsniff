// Engineered by uncoalesced
// Probe configured OpenAI (gpt-6-luna + transcription models) and NVIDIA NIM endpoints.
// Reads .env in repo root without modifying or printing secrets.

import fs from 'node:fs';
import path from 'node:path';

function loadLocalEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

async function timedFetch(url, options) {
  const start = performance.now();
  const res = await fetch(url, options);
  const ms = Math.round(performance.now() - start);
  return { res, ms };
}

async function probeOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const textModel = process.env.OPENAI_TEXT_MODEL?.trim() || 'gpt-6-luna';
  const audioModel = process.env.OPENAI_AUDIO_MODEL?.trim() || 'gpt-transcribe';

  if (!apiKey) {
    console.log('[openai] SKIPPED: OPENAI_API_KEY is not set in .env or environment.');
    return;
  }

  const headers = { Authorization: `Bearer ${apiKey}` };
  try {
    const { res, ms } = await timedFetch('https://api.openai.com/v1/models', { headers });
    if (!res.ok) {
      console.log(`[openai] ERROR listing models: HTTP ${res.status} (${ms} ms)`);
      return;
    }
    const payload = await res.json();
    const ids = new Set((payload.data || []).map((m) => m.id));
    console.log(`[openai] models OK (${ids.size} models, ${ms} ms)`);
    console.log(`[openai] ${textModel}: ${ids.has(textModel) ? 'AVAILABLE' : 'NOT FOUND in /v1/models'}`);
    console.log(`[openai] ${audioModel}: ${ids.has(audioModel) ? 'AVAILABLE' : 'NOT FOUND in /v1/models'}`);

    if (ids.has(textModel)) {
      const chatRes = await timedFetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: textModel,
          messages: [{ role: 'user', content: 'Reply with OK.' }],
          max_completion_tokens: 16,
        }),
      });
      console.log(`[openai] ${textModel} completion check: HTTP ${chatRes.res.status} (${chatRes.ms} ms)`);
    }
  } catch (err) {
    console.log(`[openai] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function probeNvidiaNim() {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  const baseUrl = (process.env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');

  if (!apiKey) {
    console.log('[nvidia-nim] SKIPPED: NVIDIA_API_KEY is not set in .env or environment.');
    return;
  }

  try {
    const { res, ms } = await timedFetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      console.log(`[nvidia-nim] ERROR listing models: HTTP ${res.status} (${ms} ms)`);
      return;
    }
    const payload = await res.json();
    const models = (payload.data || []).map((m) => m.id);
    const speechMatches = models.filter((id) => /parakeet|canary|whisper|audio|speech|asr/i.test(id));
    console.log(`[nvidia-nim] models OK (${models.length} models, ${ms} ms)`);
    console.log(`[nvidia-nim] speech/audio matches (${speechMatches.length}): ${speechMatches.slice(0, 8).join(', ') || 'none listed on /v1/models'}`);
  } catch (err) {
    console.log(`[nvidia-nim] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  }
}

loadLocalEnv(path.join(process.cwd(), '.env'));
await probeOpenAI();
await probeNvidiaNim();
