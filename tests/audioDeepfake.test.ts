// Engineered by uncoalesced
import { describe, expect, it } from 'vitest';
import { analyzeAudioSamples } from '../src/lib/audioDeepfake';

describe('On-device voice deepfake waveform forensics', () => {
  it('flags 16 kHz audio with dead-flat digital silence and narrow dynamic range', () => {
    const sampleRate = 16000;
    const samples = new Float32Array(sampleRate * 2);
    // First second: constant-level tone; second second: exact zero digital silence (50% flat silence).
    for (let i = 0; i < sampleRate; i++) {
      samples[i] = 0.2 * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
    }

    const report = analyzeAudioSamples(samples, sampleRate, 2.0);
    expect(report.riskLevel).toBe('danger');
    expect(report.silenceFlatnessPercent).toBeGreaterThanOrEqual(45);
    expect(report.clues.length).toBeGreaterThanOrEqual(2);
  });

  it('clears 44.1 kHz natural waveform with ambient noise floor and wide dynamic range', () => {
    const sampleRate = 44100;
    const samples = new Float32Array(sampleRate * 2);
    for (let i = 0; i < samples.length; i++) {
      // Natural ambient background > 0.002 so no dead digital silence, plus soft + loud syllables.
      const env = i < sampleRate ? 0.015 : 0.65;
      samples[i] = env * Math.sin((2 * Math.PI * 180 * i) / sampleRate);
    }

    const report = analyzeAudioSamples(samples, sampleRate, 2.0);
    expect(report.riskLevel).toBe('safe');
    expect(report.silenceFlatnessPercent).toBe(0);
    expect(report.dynamicRangeDb).toBeGreaterThanOrEqual(20);
  });
});
