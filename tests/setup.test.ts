// Engineered by uncoalesced
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import worker from '../worker/index';

describe('ScamSniffer baseline scaffold', () => {
  it('returns readiness status on GET /api/health without leaking secrets', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/health');
    const res = await worker.fetch(req, {
      APP_ENV: 'test',
      APP_DOMAIN: 'scamsniff.uncoalesced.com',
      NVIDIA_API_KEY: 'nvapi-test-secret',
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const raw = await res.text();
    expect(raw).not.toContain('nvapi-test-secret');

    const data = JSON.parse(raw);
    expect(data.ok).toBe(true);
    expect(data.providers.nvidiaNim.configured).toBe(true);
    expect(data.providers.nvidiaNim.ultraModel).toBe('nvidia/nemotron-3-ultra-550b-a55b');
  });

  it('returns 404 for unknown /api/* routes', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/does-not-exist');
    const res = await worker.fetch(req, {});
    expect(res.status).toBe(404);
  });

  it('keeps generated 18x18 mark centered with empty 2x2 core', () => {
    const svgPath = path.resolve(process.cwd(), 'assets/logo/scamsniff-mark.svg');
    const svg = fs.readFileSync(svgPath, 'utf8');
    expect(svg).toContain('viewBox="0 0 900 900"');
    expect(svg).toContain('#EF2D56');
    expect(svg).toContain('#333333');
    // Center 2x2 cells in 18x18 (50px cell) have centers at 425, 475.
    expect(svg).not.toContain('cx="425.0" cy="425.0"');
    expect(svg).not.toContain('cx="475.0" cy="425.0"');
    expect(svg).not.toContain('cx="425.0" cy="475.0"');
    expect(svg).not.toContain('cx="475.0" cy="475.0"');
  });

  it('enforces proprietary All Rights Reserved license and uncoalesced watermark', () => {
    const license = fs.readFileSync(path.resolve(process.cwd(), 'LICENSE'), 'utf8');
    expect(license).toContain('All Rights Reserved');
    expect(license).toContain('Engineered by uncoalesced');
    expect(license).toContain('NOT open-source');

    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.license).toBe('UNLICENSED');
  });

  it('ships complete SEO and AI-agent discovery files in public/', () => {
    const required = [
      'public/robots.txt',
      'public/sitemap.xml',
      'public/llms.txt',
      'public/llm.txt',
      'public/humans.txt',
      'public/.well-known/security.txt',
    ];
    for (const rel of required) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(content).toContain('scamsniffer.uncoalesced.com');
    }
  });
});
