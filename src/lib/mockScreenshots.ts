// Engineered by uncoalesced
import { PALETTE } from './tokens';

export type MockScreenshotKind =
  | 'digital_arrest_whatsapp'
  | 'upi_refund_trap'
  | 'bank_kyc_sms'
  | 'bank_email_phish'
  | 'safe_bank_sms';

interface MockScreenSpec {
  appHeader: string;
  sender: string;
  subSender: string;
  badgeText: string;
  badgeBg: string;
  lines: string[];
  linkOrButton?: string;
}

const SPECS: Record<MockScreenshotKind, MockScreenSpec> = {
  digital_arrest_whatsapp: {
    appHeader: 'WhatsApp Video / Case Notice',
    sender: '+91 98204 00112 (CBI Officer Sharma)',
    subSender: 'Mumbai Cyber Crime Branch - Official Desk',
    badgeText: 'NON-BAILABLE WARRANT ISSUED',
    badgeBg: PALETTE.watermelon,
    lines: [
      'NOTICE: FedEx Parcel #FX992817 linked to your Aadhaar',
      'was seized at Mumbai Customs with illegal MDMA.',
      '',
      'You are now under DIGITAL ARREST for money laundering.',
      '1. Stay on this video call and lock your door.',
      '2. Do NOT tell your family or hang up.',
      '3. Transfer Rs. 45,000 to RBI Safe Verification Account',
      '   within 30 minutes to clear your Aadhaar record.',
    ],
    linkOrButton: 'UPI ID: rbi.verify.desk@okaxis',
  },
  upi_refund_trap: {
    appHeader: 'UPI Collect Request',
    sender: 'rbi.refund.help@okaxis',
    subSender: 'Cashback & Tax Refund Desk',
    badgeText: 'REQUESTING RS. 15,000.00',
    badgeBg: PALETTE.watermelon,
    lines: [
      'Your Rs. 15,000 government cashback refund is ready.',
      'Tap APPROVE below and enter your 6-digit UPI PIN',
      'within 5 minutes to RECEIVE the amount directly',
      'into your bank account.',
      '',
      'Do not share this code. Expires in 04:42.',
    ],
    linkOrButton: 'ENTER UPI PIN TO RECEIVE RS. 15,000',
  },
  bank_kyc_sms: {
    appHeader: 'Messages - SMS Inbox',
    sender: '+91 81049 22190',
    subSender: 'Today, 11:32 AM',
    badgeText: 'URGENT KYC SUSPENSION',
    badgeBg: PALETTE.sandyBrown,
    lines: [
      'URGENT: Dear SBI Customer, your PAN KYC has expired.',
      'Your bank account and netbanking will be BLOCKED',
      'within 2 hours today.',
      '',
      'Download our official verification APK immediately',
      'and share the OTP to avoid permanent freeze:',
    ],
    linkOrButton: 'http://sbi-kyc-verify-now.xyz/update.apk',
  },
  bank_email_phish: {
    appHeader: 'Email Inbox - Urgent Notice',
    sender: 'From: sbi.kyc.alert.desk@gmail.com',
    subSender: 'Subject: FINAL NOTICE - Savings Account Freeze Tonight',
    badgeText: 'ACCOUNT HOLD AT 6:00 PM',
    badgeBg: PALETTE.watermelon,
    lines: [
      'Dear Account Holder,',
      'Your savings account is marked for RBI suspension.',
      'Verify your PAN, debit card CVV, and OTP before 6 PM',
      'at the secure link below to prevent account closure.',
      '',
      'Do not reply to this email or contact branch staff.',
    ],
    linkOrButton: 'http://sbi-netbank-verify.top/login',
  },
  safe_bank_sms: {
    appHeader: 'Messages - SMS Inbox',
    sender: 'AX-HDFCBK-S',
    subSender: 'Today, 10:15 AM (TRAI Service Header)',
    badgeText: 'TRANSACTION ALERT',
    badgeBg: PALETTE.palmLeaf,
    lines: [
      'Dear Customer, INR 1,250.00 has been debited from',
      'Account XX4821 on 05-Dec-2026 via UPI Ref 6340192837.',
      'Available Balance: INR 18,420.50.',
      '',
      'If you did not authorize this transaction, call the',
      'toll-free number printed on the back of your card.',
    ],
  },
};

export function generateDemoScreenshot(kind: MockScreenshotKind): string {
  const spec = SPECS[kind];
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 880;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = PALETTE.groundDark;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = PALETTE.surfaceLight;
  ctx.fillRect(36, 36, 648, 808);

  ctx.fillStyle = PALETTE.graphite;
  ctx.fillRect(36, 36, 648, 86);

  ctx.fillStyle = PALETTE.porcelain;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(spec.appHeader, 64, 88);

  ctx.fillStyle = PALETTE.graphite;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(spec.sender, 64, 174);

  ctx.fillStyle = PALETTE.mutedLight;
  ctx.font = '18px sans-serif';
  ctx.fillText(spec.subSender, 64, 208);

  ctx.fillStyle = spec.badgeBg;
  ctx.fillRect(64, 240, 592, 54);
  ctx.fillStyle = PALETTE.porcelain;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(spec.badgeText, 84, 274);

  ctx.fillStyle = PALETTE.porcelain;
  ctx.fillRect(64, 320, 592, 390);
  ctx.strokeStyle = PALETTE.borderLight;
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 320, 592, 390);

  ctx.fillStyle = PALETTE.graphite;
  ctx.font = '21px sans-serif';
  let y = 368;
  for (const line of spec.lines) {
    if (line) {
      ctx.fillText(line, 86, y);
    }
    y += 38;
  }

  if (spec.linkOrButton) {
    ctx.fillStyle = PALETTE.groundDark;
    ctx.fillRect(64, 736, 592, 68);
    ctx.fillStyle = PALETTE.watermelonTint;
    ctx.font = 'bold 19px monospace';
    ctx.fillText(spec.linkOrButton, 86, 778);
  }

  return canvas.toDataURL('image/jpeg', 0.85);
}

export async function resizeImageFileToDataUrl(file: File, maxWidth = 1024): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
