// Engineered by uncoalesced
import { describe, expect, it } from 'vitest';
import { analyzeLocally } from '../src/lib/localDetector';
import { DEMO_SCENARIOS } from '../src/lib/scenarios';

describe('ScamSniff local Hook detector', () => {
  it('flags Digital Arrest call scenario with high risk and isolation tactics', () => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === 'digital-arrest-call')!;
    const res = analyzeLocally(scenario.text, 'live_call');

    expect(res.riskLevel).toBe('danger');
    expect(res.riskScore).toBeGreaterThanOrEqual(75);
    expect(res.scamCategory).toBe('digital_arrest');

    const tactics = new Set(res.signals.map((s) => s.tactic));
    expect(tactics.has('authority_impersonation')).toBe(true);
    expect(tactics.has('secrecy_isolation')).toBe(true);
    expect(tactics.has('fear_threat')).toBe(true);
    expect(tactics.has('payment_otp_remote')).toBe(true);
    expect(res.whatToSayNow.length).toBeGreaterThan(20);
  });

  it('flags Cloned-Voice Relative Emergency and provides safeQuestionCheck', () => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === 'cloned-voice-relative')!;
    const res = analyzeLocally(scenario.text, 'live_call');

    expect(res.riskLevel).toBe('danger');
    expect(res.scamCategory).toBe('cloned_voice_relative');
    expect(res.safeQuestionCheck).toBeTruthy();
    expect(res.signals.some((s) => s.tactic === 'cloned_voice_emergency')).toBe(true);
    expect(res.signals.some((s) => s.tactic === 'secrecy_isolation')).toBe(true);
  });

  it('flags fake Bank KYC SMS with lookalike .xyz / .apk URL and urgency', () => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === 'bank-kyc-sms')!;
    const res = analyzeLocally(scenario.text, 'message');

    expect(res.riskLevel).toBe('danger');
    expect(res.scamCategory).toBe('bank_kyc');
    expect(res.signals.some((s) => s.tactic === 'payment_otp_remote')).toBe(true);
    expect(res.signals.some((s) => s.tactic === 'urgency_deadline')).toBe(true);
  });

  it('flags UPI PIN-to-receive refund trap as danger with explicit UPI rule', () => {
    const res = analyzeLocally(
      'Approve Rs. 15,000 collect request and enter your UPI PIN to receive cashback refund within 5 minutes.',
      'message',
    );

    expect(res.riskLevel).toBe('danger');
    expect(res.scamCategory).toBe('upi_refund');
    expect(res.plainSummary.toLowerCase()).toContain('never enter your upi pin');
  });

  it('keeps legitimate bank transaction alert SAFE with zero false-positive signals', () => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === 'safe-bank-alert')!;
    const res = analyzeLocally(scenario.text, 'message');

    expect(res.riskLevel).toBe('safe');
    expect(res.riskScore).toBeLessThanOrEqual(20);
    expect(res.signals).toHaveLength(0);
    expect(res.scamCategory).toBe('none');
  });
});
