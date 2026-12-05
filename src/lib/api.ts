// Engineered by uncoalesced
import type { AnalyzeRequest, AnalyzeResponse } from './types';

export interface ProviderSummary {
  openai: {
    configured: boolean;
    textModel: string;
    audioModel: string;
  };
  nvidiaNim: {
    configured: boolean;
    baseUrl: string;
    textModel?: string;
    fallbackModel?: string;
    visionModel?: string;
  };
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  env: string;
  domain: string;
  providers: ProviderSummary;
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse | null> {
  try {
    const res = await fetch('/api/health', { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function analyzeWithEdge(
  payload: AnalyzeRequest,
  signal?: AbortSignal,
): Promise<AnalyzeResponse | null> {
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AnalyzeResponse;
    if (!data || !data.ok) return null;
    return data;
  } catch {
    return null;
  }
}

export interface EmergencyMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface EmergencyApiResult {
  ok: boolean;
  reply?: string;
  steps?: string[];
  escalateToAuthorities?: boolean;
  recommendedLinks?: Array<{ label: string; url: string }>;
  offTopic?: boolean;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
  remainingRequests?: number;
  message?: string;
}

export interface EmergencyDocumentAttachment {
  name: string;
  text: string;
}

export async function sendEmergencyMessage(
  messages: EmergencyMessage[],
  attachments: {
    images?: string[];
    documents?: EmergencyDocumentAttachment[];
  } = {},
  signal?: AbortSignal,
): Promise<EmergencyApiResult> {
  try {
    const res = await fetch('/api/emergency', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        messages,
        images: attachments.images ?? [],
        documents: attachments.documents ?? [],
      }),
    });
    const data = (await res.json()) as EmergencyApiResult;
    return data;
  } catch {
    return {
      ok: false,
      message: 'Could not reach Emergency Advisor. If urgent in India, call 1930 or open cybercrime.gov.in.',
    };
  }
}

export interface DeepfakeResult {
  ok: boolean;
  verdict?: 'likely_authentic' | 'suspicious' | 'likely_deepfake';
  confidenceScore?: number;
  headline?: string;
  summary?: string;
  visualClues?: string[];
  livenessTests?: string[];
  nextSteps?: string[];
  message?: string;
}

export async function analyzeDeepfake(
  frames: string[],
  contextNote = '',
  signal?: AbortSignal,
): Promise<DeepfakeResult> {
  try {
    const res = await fetch('/api/deepfake', {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ frames, contextNote }),
    });
    return (await res.json()) as DeepfakeResult;
  } catch {
    return {
      ok: false,
      message: 'Could not reach deepfake check service. Use the 5-second liveness tests below right away.',
    };
  }
}

export async function transcribeAudioChunk(
  audioBlob: Blob,
  signal?: AbortSignal,
): Promise<{ ok: boolean; text?: string; fallback?: string }> {
  try {
    const form = new FormData();
    form.append('file', audioBlob, 'call-chunk.webm');
    const res = await fetch('/api/transcribe', {
      method: 'POST',
      signal,
      body: form,
    });
    const data = (await res.json()) as { ok: boolean; text?: string; fallback?: string };
    return data;
  } catch {
    return { ok: false, fallback: 'web-speech' };
  }
}
