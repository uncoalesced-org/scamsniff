// Engineered by uncoalesced
const MAX_DOC_CHARS = 5000;

function extractPrintablePdfText(bytes: Uint8Array): string {
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const chunks: string[] = [];

  // Extract parenthesized PDF text string literals: (Hello World) Tj / TJ
  const literalRx = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
  for (const match of raw.matchAll(literalRx)) {
    const cleaned = match[1]
      .replace(/\\n/g, ' ')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\([()\\])/g, '$1')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 3 && /[a-zA-Z0-9]{2,}/.test(cleaned)) {
      chunks.push(cleaned);
      if (chunks.join(' ').length >= MAX_DOC_CHARS) break;
    }
  }

  const joined = chunks.join(' ').replace(/\s+/g, ' ').trim();
  if (joined.length >= 6) {
    return joined.slice(0, MAX_DOC_CHARS);
  }

  return '[PDF had no selectable text layer (likely a scanned image PDF). Try taking a screenshot of the page and attaching it as an image.]';
}

export async function extractDocumentText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const buf = new Uint8Array(await file.arrayBuffer());
    return extractPrintablePdfText(buf);
  }

  const text = await file.text();
  return text.replace(/\u0000/g, '').trim().slice(0, MAX_DOC_CHARS);
}
