// Engineered by uncoalesced
import type { AnalyzeRequest, AnalyzeResponse } from './types';

async function postJson<T>(
  url: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<{ httpOk: boolean; data: T } | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as T;
    return { httpOk: res.ok, data };
  } catch {
    return null;
  }
}

export async function analyzeWithEdge(
  payload: AnalyzeRequest,
  signal?: AbortSignal,
): Promise<AnalyzeResponse | null> {
  const result = await postJson<AnalyzeResponse>('/api/analyze', payload, signal);
  if (!result || !result.httpOk || !result.data || !result.data.ok) return null;
  return result.data;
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
  const result = await postJson<EmergencyApiResult>(
    '/api/emergency',
    {
      messages,
      images: attachments.images ?? [],
      documents: attachments.documents ?? [],
    },
    signal,
  );
  return (
    result?.data ?? {
      ok: false,
      message: 'Could not reach Emergency Advisor. If urgent in India, call 1930 or open cybercrime.gov.in.',
    }
  );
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
  const result = await postJson<DeepfakeResult>('/api/deepfake', { frames, contextNote }, signal);
  return (
    result?.data ?? {
      ok: false,
      message: 'Could not reach deepfake check service. Use the 5-second liveness tests below right away.',
    }
  );
}
