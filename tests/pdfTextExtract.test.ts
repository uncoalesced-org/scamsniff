// Engineered by uncoalesced
import { describe, expect, it } from 'vitest';
import { extractDocumentText } from '../src/lib/pdfTextExtract';

describe('Document & PDF text extractor', () => {
  it('extracts plain text from .txt and .eml files', async () => {
    const file = new File(['From: test@example.com\nUrgent notice'], 'alert.txt', {
      type: 'text/plain',
    });
    const text = await extractDocumentText(file);
    expect(text).toContain('From: test@example.com');
    expect(text).toContain('Urgent notice');
  });

  it('extracts readable text literals from a PDF file', async () => {
    const fakePdf = '%PDF-1.4\n1 0 obj\n<< /Length 44 >>\nstream\nBT (Fake CBI Warrant Notice) Tj ET\nendstream';
    const file = new File([fakePdf], 'warrant.pdf', { type: 'application/pdf' });
    const text = await extractDocumentText(file);
    expect(text).toContain('Fake CBI Warrant Notice');
  });

  it('returns clear scanned-PDF fallback note when no text layer exists', async () => {
    const binaryOnlyPdf = '%PDF-1.4\n1 0 obj\n<< /Type /Page >>\nendobj';
    const file = new File([binaryOnlyPdf], 'scan.pdf', { type: 'application/pdf' });
    const text = await extractDocumentText(file);
    expect(text).toContain('scanned image PDF');
  });
});
