// Engineered by uncoalesced
import type { RiskLevel } from './types';

export interface AudioForensicReport {
  riskLevel: RiskLevel;
  headline: string;
  summary: string;
  durationSec: number;
  silenceFlatnessPercent: number;
  dynamicRangeDb: number;
  clues: string[];
  advice: string[];
}

export function analyzeAudioSamples(
  channel: Float32Array,
  sampleRate: number,
  durationSec: number,
): AudioForensicReport {
  // Slice into 20 ms windows to measure silence-floor flatness and amplitude dynamics.
  const winSize = Math.max(128, Math.floor(sampleRate * 0.02));
  const rmsList: number[] = [];
  for (let i = 0; i < channel.length; i += winSize) {
    const end = Math.min(channel.length, i + winSize);
    let sumSq = 0;
    for (let j = i; j < end; j++) {
      sumSq += channel[j] * channel[j];
    }
    rmsList.push(Math.sqrt(sumSq / Math.max(1, end - i)));
  }

  const peakRms = rmsList.reduce((m, v) => (v > m ? v : m), 0.0001);
  const silentWindows = rmsList.filter((v) => v < 0.0008).length;
  const silenceFlatnessPercent = Math.round((silentWindows / Math.max(1, rmsList.length)) * 100);

  const activeRms = rmsList.filter((v) => v >= 0.001);
  const minActive = activeRms.reduce((m, v) => (v < m ? v : m), peakRms);
  const dynamicRangeDb = Math.round(20 * Math.log10(peakRms / Math.max(0.00005, minActive)));

  const clues: string[] = [];
  let suspicion = 0;

  if (silenceFlatnessPercent >= 25) {
    suspicion += 2;
    clues.push(
      `${silenceFlatnessPercent}% of pauses have unnaturally flat digital silence (common in AI TTS / voice clones).`,
    );
  } else {
    clues.push(`Natural ambient room noise present in pauses (${silenceFlatnessPercent}% flat silence).`);
  }

  if (dynamicRangeDb < 18) {
    suspicion += 2;
    clues.push(
      `Low vocal dynamic range (${dynamicRangeDb} dB), typical of heavily compressed or synthesized speech.`,
    );
  } else {
    clues.push(`Normal vocal dynamic range (${dynamicRangeDb} dB).`);
  }

  if (sampleRate === 16000 || sampleRate === 22050 || sampleRate === 24000) {
    suspicion += 1;
    clues.push(`Audio sample rate (${sampleRate} Hz) matches common AI speech synthesis exports.`);
  }

  const riskLevel: RiskLevel =
    suspicion >= 3 ? 'danger' : suspicion >= 2 ? 'caution' : 'safe';

  const headline =
    riskLevel === 'danger'
      ? 'SUSPICIOUS VOICE SIGNAL: Possible AI Voice Clone'
      : riskLevel === 'caution'
        ? 'MIXED AUDIO SIGNALS: Verify Caller Independently'
        : 'No obvious synthetic silence artifacts detected';

  const summary =
    riskLevel === 'safe'
      ? 'Waveform noise-floor looks natural, but never send money on an urgent voice note alone.'
      : 'AI voice clones often have ultra-flat pauses and narrow vocal dynamics. Always call the person back on their saved number.';

  return {
    riskLevel,
    headline,
    summary,
    durationSec: Math.round(durationSec * 10) / 10,
    silenceFlatnessPercent,
    dynamicRangeDb,
    clues,
    advice: [
      'Hang up and call your relative directly on their saved regular phone number.',
      'Ask a private family memory question an AI clone cannot answer.',
      'Never transfer UPI money to a new or "friend\'s" number under urgency.',
    ],
  };
}

export async function analyzeVoiceAudioFile(file: File): Promise<AudioForensicReport> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    throw new Error('Browser Web Audio API is unavailable on this device.');
  }

  const ctx = new AudioCtx();
  try {
    const buf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(buf);
    const channel = audioBuffer.getChannelData(0);
    return analyzeAudioSamples(channel, audioBuffer.sampleRate, audioBuffer.duration);
  } finally {
    await ctx.close().catch(() => {});
  }
}
