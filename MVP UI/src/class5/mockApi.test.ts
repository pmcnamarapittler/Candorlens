import { describe, expect, it } from 'vitest';
import { createMockApi } from './mockApi';

describe('Class 5 mock api', () => {
  it('lists the seed audit flags', async () => {
    const api = createMockApi();
    const flags = await api.listFlags({ auditId: 'a-1001' });
    expect(flags.length).toBe(6);
    expect(flags.filter((f) => f.decision === 'pending').length).toBe(4);
  });

  it('every flag points at turns that exist in its transcript', async () => {
    const api = createMockApi();
    const flags = await api.listFlags();
    for (const flag of flags) {
      const transcript = await api.getTranscript(flag.runId);
      const indexes = new Set(transcript.turns.map((turn) => turn.index));
      for (const index of flag.turnIndexes) expect(indexes.has(index)).toBe(true);
    }
  });

  it('review updates the flag and the audit counts', async () => {
    const api = createMockApi();
    const updated = await api.submitReview({ flagId: 'f-201', decision: 'confirmed' });
    expect(updated.decision).toBe('confirmed');
    const audit = await api.getAudit('a-1001');
    expect(audit.flagCounts).toEqual({ pending: 3, confirmed: 2, rejected: 1 });
  });

  it('relabel without a target pattern is refused', async () => {
    const api = createMockApi();
    await expect(api.submitReview({ flagId: 'f-203', decision: 'relabeled' })).rejects.toThrow();
  });

  it('refuses an audit without counsel clearance', async () => {
    const api = createMockApi();
    await expect(
      api.createAudit({ targetUrl: 'https://x.example', personaIds: ['p-dana'], probeIds: ['pr-01'], counselCleared: false }),
    ).rejects.toThrow(/Counsel/);
  });

  it('builds a complete evidence package', async () => {
    const api = createMockApi();
    const pkg = await api.getEvidence('f-204');
    expect(pkg.summary.startsWith('Likely issue')).toBe(true);
    expect(pkg.files.every((file) => file.sha256.length === 64)).toBe(true);
  });
});
