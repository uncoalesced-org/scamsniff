// Engineered by uncoalesced
import { describe, expect, it } from 'vitest';
import { inspectIndiaIdentifier } from '../src/lib/indiaIntel';

describe('India identifier on-device intelligence', () => {
  it('recognizes official TRAI DLT bank SMS header AX-HDFCBK-S as safe format', () => {
    const res = inspectIndiaIdentifier('AX-HDFCBK-S');
    expect(res.inputType).toBe('sms_header');
    expect(res.riskLevel).toBe('safe');
  });

  it('recognizes official TRAI 1600xx banking call series as safe format', () => {
    const res = inspectIndiaIdentifier('1600123456');
    expect(res.inputType).toBe('phone');
    expect(res.riskLevel).toBe('safe');
  });

  it('flags foreign scam hub numbers like +855 as danger', () => {
    const res = inspectIndiaIdentifier('+855 9281 4421');
    expect(res.inputType).toBe('phone');
    expect(res.riskLevel).toBe('danger');
  });

  it('flags 10-digit personal mobile numbers as caution for bank/police claims', () => {
    const res = inspectIndiaIdentifier('+91 98204 00112');
    expect(res.inputType).toBe('phone');
    expect(res.riskLevel).toBe('caution');
  });

  it('flags impersonation UPI IDs like rbi.verify.desk@okaxis as danger', () => {
    const res = inspectIndiaIdentifier('rbi.verify.desk@okaxis');
    expect(res.inputType).toBe('upi');
    expect(res.riskLevel).toBe('danger');
  });

  it('flags free webmail spoofing Indian banks like sbi.kyc.alert@gmail.com as danger', () => {
    const res = inspectIndiaIdentifier('sbi.kyc.alert@gmail.com');
    expect(res.inputType).toBe('email');
    expect(res.riskLevel).toBe('danger');
  });

  it('recognizes official Indian bank email domains as safe format', () => {
    const res = inspectIndiaIdentifier('alerts@hdfcbank.com');
    expect(res.inputType).toBe('email');
    expect(res.riskLevel).toBe('safe');
  });

  it('recognizes verified RBI and India official helpline numbers as safe', () => {
    for (const num of ['14448', '14440', '9999041935', '+91 99990 41935', '1930', '18001201740']) {
      const res = inspectIndiaIdentifier(num);
      expect(res.inputType).toBe('phone');
      expect(res.riskLevel).toBe('safe');
    }
  });
});
