// Engineered by uncoalesced
export type RiskLevel = 'safe' | 'caution' | 'danger';

export type HookTacticId =
  | 'authority_impersonation'
  | 'urgency_deadline'
  | 'secrecy_isolation'
  | 'fear_threat'
  | 'payment_otp_remote'
  | 'cloned_voice_emergency';

export type ScamCategory =
  | 'digital_arrest'
  | 'bank_kyc'
  | 'upi_refund'
  | 'cloned_voice_relative'
  | 'courier_customs'
  | 'job_investment'
  | 'phishing_link'
  | 'none';

export interface DetectedSignal {
  tactic: HookTacticId;
  label: string;
  quote: string;
  explanation: string;
  severity: 'medium' | 'high';
}

export interface AnalyzeRequest {
  mode: 'live_call' | 'message';
  text: string;
  imageDataUrl?: string;
}

export interface OfficialHelpline {
  label: string;
  value: string;
}

export interface AnalyzeResponse {
  ok: boolean;
  riskLevel: RiskLevel;
  riskScore: number;
  scamCategory: ScamCategory;
  headline: string;
  plainSummary: string;
  signals: DetectedSignal[];
  whatToSayNow: string;
  safeQuestionCheck?: string;
  actionChecklist: string[];
  officialHelplines: OfficialHelpline[];
  providerUsed: string;
  modelUsed: string;
  latencyMs: number;
  fallbackUsed: boolean;
}

export interface DemoScenario {
  id: string;
  title: string;
  subtitle: string;
  mode: 'live_call' | 'message';
  text: string;
  liveLines?: string[];
  expectedRisk: RiskLevel;
}
