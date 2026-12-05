// Engineered by uncoalesced
import { describe, expect, it } from 'vitest';
import { inspectRawEmailHeaders, SAMPLE_PHISHING_EML } from '../src/lib/emailPrivacyCheck';

describe('Zero-Open Email Privacy Inspector', () => {
  it('flags spoofed bank Gmail, SPF fail, Reply-To mismatch, and hidden 1x1 tracking pixel', () => {
    const report = inspectRawEmailHeaders(SAMPLE_PHISHING_EML);
    expect(report.riskLevel).toBe('danger');
    expect(report.trackingPixelsFound).toBe(1);
    expect(report.findings.some((f) => f.includes('SPF/DKIM/DMARC fail'))).toBe(true);
    expect(report.findings.some((f) => f.includes('tracking pixel'))).toBe(true);
  });

  it('clears an authenticated bank email with zero tracking pixels', () => {
    const cleanEml = `From: HDFC Bank Alerts <alerts@hdfcbank.com>
Reply-To: alerts@hdfcbank.com
Return-Path: <alerts@hdfcbank.com>
Authentication-Results: mx.google.com; spf=pass; dkim=pass; dmarc=pass
Subject: Monthly Statement Ready

<html><body><p>Your statement is ready inside your official app.</p></body></html>`;

    const report = inspectRawEmailHeaders(cleanEml);
    expect(report.riskLevel).toBe('safe');
    expect(report.trackingPixelsFound).toBe(0);
  });
});
