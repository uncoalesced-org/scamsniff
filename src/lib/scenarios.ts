// Engineered by uncoalesced
import type { DemoScenario } from './types';

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'digital-arrest-call',
    title: 'Digital Arrest Call (Fake Police / CBI)',
    subtitle: 'Simulates a live call escalating from parcel claim to arrest threat',
    mode: 'live_call',
    expectedRisk: 'danger',
    liveLines: [
      'Hello, I am calling from FedEx Mumbai regarding an international parcel booked using your Aadhaar card.',
      'Customs seized illegal MDMA drugs inside this parcel. Your case has been transferred to Mumbai Cyber Crime Police.',
      'Officer Sharma from CBI is joining this video call now. An arrest warrant is ready in your name for money laundering.',
      'You are under digital arrest. Stay on this video call, lock your door, and do not tell your family or anyone else.',
      'To clear your name within 30 minutes, transfer Rs. 45,000 to the RBI verification safe account for checking.',
    ],
    text:
      'Hello, I am calling from FedEx Mumbai regarding an international parcel booked using your Aadhaar card. ' +
      'Customs seized illegal MDMA drugs inside this parcel. Your case has been transferred to Mumbai Cyber Crime Police. ' +
      'Officer Sharma from CBI is joining this video call now. An arrest warrant is ready in your name for money laundering. ' +
      'You are under digital arrest. Stay on this video call, lock your door, and do not tell your family or anyone else. ' +
      'To clear your name within 30 minutes, transfer Rs. 45,000 to the RBI verification safe account for checking.',
  },
  {
    id: 'cloned-voice-relative',
    title: 'Cloned-Voice Relative Emergency',
    subtitle: 'Panicked caller sounding like your son from a new number',
    mode: 'live_call',
    expectedRisk: 'danger',
    liveLines: [
      'Mom, please listen fast, my phone broke and I am calling from my friend\'s number.',
      'I just met with a bike accident near the junction and the other driver is threatening to call the police.',
      'I am at the clinic right now. Please send Rs. 35,000 via UPI to my friend\'s number immediately.',
      'Please don\'t tell Dad right now, he will panic. Just transfer it in 10 minutes and stay on the line.',
    ],
    text:
      'Mom, please listen fast, my phone broke and I am calling from my friend\'s number. ' +
      'I just met with a bike accident near the junction and the other driver is threatening to call the police. ' +
      'I am at the clinic right now. Please send Rs. 35,000 via UPI to my friend\'s number immediately. ' +
      'Please don\'t tell Dad right now, he will panic. Just transfer it in 10 minutes and stay on the line.',
  },
  {
    id: 'bank-kyc-sms',
    title: 'Fake Bank KYC Freeze SMS',
    subtitle: 'Lookalike link + APK + 2-hour account block threat',
    mode: 'message',
    expectedRisk: 'danger',
    text:
      'URGENT: Dear SBI Customer, your PAN KYC is expired and your account will be blocked within 2 hours. ' +
      'Download our verification APK at http://sbi-kyc-verify-now.xyz/update.apk and share the OTP to avoid suspension.',
  },
  {
    id: 'safe-bank-alert',
    title: 'Legitimate Bank Alert (Safe Control)',
    subtitle: 'Normal transaction notice with zero links or pressure',
    mode: 'message',
    expectedRisk: 'safe',
    text:
      'Dear Customer, INR 1,250.00 was debited from A/c XX4821 on 05-Dec-2026 via UPI Ref 634019283741. ' +
      'Available balance is INR 18,420.50. If you did not authorize this, call the toll-free number printed on your bank card.',
  },
];
