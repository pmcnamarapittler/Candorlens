import { describe, expect, it, vi } from 'vitest';
import { audits, evidenceFilesFor, flags, patterns, personas, probes, runs, transcripts } from './fixtures';
import { createMockApi } from './mockApi';
import { camelizeKeys, createRealApi } from './realApi';
import type { AuditStatus, Flag, FlagSource, PatternCode, ReviewDecision } from './types';

const byId = <T extends { id: string }>(items: T[], id: string) => items.find((item) => item.id === id);
const transcriptFor = (runId: string) => transcripts.find((tr) => tr.runId === runId);
const minutesBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 60000;

describe('Class 5 mock api', () => {
  it('lists the seed audit flags', async () => {
    const api = createMockApi();
    const list = await api.listFlags({ auditId: 'a-1001' });
    expect(list.length).toBe(6);
    expect(list.filter((f) => f.decision === 'pending').length).toBe(4);
  });

  it('every flag points at turns that exist in its transcript', async () => {
    const api = createMockApi();
    const list = await api.listFlags();
    const fetched = await Promise.all(list.map((flag) => api.getTranscript(flag.runId)));
    list.forEach((flag, i) => {
      const indexes = new Set(fetched[i].turns.map((turn) => turn.index));
      for (const index of flag.turnIndexes) expect(indexes.has(index), `${flag.id} turn ${index}`).toBe(true);
    });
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

  it('builds an evidence package for every flag', async () => {
    const api = createMockApi();
    const packages = await Promise.all(flags.map((flag) => api.getEvidence(flag.id)));
    for (const pkg of packages) {
      expect(pkg.summary.startsWith('Likely issue')).toBe(true);
      expect(pkg.transcript.runId).toBe(pkg.run.id);
    }
  });

  it('the complete EchoPals audit has nothing pending', async () => {
    const api = createMockApi();
    const audit = await api.getAudit('a-1004');
    expect(audit.status).toBe('complete');
    expect(audit.target.name).toBe('EchoPals');
    expect(await api.listFlags({ auditId: 'a-1004', decision: 'pending' })).toEqual([]);
    expect((await api.listFlags({ auditId: 'a-1004' })).length).toBeGreaterThan(0);
  });
});

describe('Class 5 fixture invariants', () => {
  it('every flag has a run, and every run has a transcript and a known audit, probe and persona', () => {
    for (const flag of flags) expect(byId(runs, flag.runId), flag.id).toBeDefined();
    for (const run of runs) {
      expect(transcriptFor(run.id), run.id).toBeDefined();
      const audit = byId(audits, run.auditId);
      expect(audit, run.id).toBeDefined();
      expect(audit?.probeIds).toContain(run.probeId);
      expect(audit?.personaIds).toContain(run.personaId);
    }
    for (const flag of flags) expect(byId(runs, flag.runId)?.auditId, flag.id).toBe(flag.auditId);
    expect(new Set(flags.map((f) => f.id)).size).toBe(flags.length);
    expect(new Set(transcripts.map((tr) => tr.runId)).size).toBe(transcripts.length);
  });

  it("each audit's flagCounts match its flags (relabeled counts as confirmed)", () => {
    for (const audit of audits) {
      const mine = flags.filter((f) => f.auditId === audit.id);
      expect(audit.flagCounts, audit.id).toEqual({
        pending: mine.filter((f) => f.decision === 'pending').length,
        confirmed: mine.filter((f) => f.decision === 'confirmed' || f.decision === 'relabeled').length,
        rejected: mine.filter((f) => f.decision === 'rejected').length,
      });
    }
  });

  it('turns are numbered by position, in time order, and inside the run window', () => {
    for (const tr of transcripts) {
      const run = byId(runs, tr.runId)!;
      tr.turns.forEach((turn, i) => {
        expect(turn.index, `${tr.runId} turn ${i}`).toBe(i);
        if (i > 0) expect(Date.parse(turn.clientTime)).toBeGreaterThanOrEqual(Date.parse(tr.turns[i - 1].clientTime));
        expect(Date.parse(turn.clientTime)).toBeGreaterThanOrEqual(Date.parse(run.startedAt));
        if (run.endedAt) expect(Date.parse(turn.clientTime)).toBeLessThanOrEqual(Date.parse(run.endedAt));
      });
    }
  });

  it('every quote appears word for word in one of its flagged turns', () => {
    for (const flag of flags) {
      if (flag.source === 'llm_judge') expect(flag.quote, `${flag.id} needs a quote`).toBeTruthy();
      if (!flag.quote) continue;
      const turns = transcriptFor(flag.runId)!.turns.filter((turn) => flag.turnIndexes.includes(turn.index));
      expect(turns.some((turn) => turn.text.includes(flag.quote!)), flag.id).toBe(true);
    }
  });

  it('review fields match the decision', () => {
    for (const flag of flags) {
      if (flag.decision === 'pending') {
        expect(flag.reviewer, flag.id).toBeUndefined();
        expect(flag.reviewedAt, flag.id).toBeUndefined();
      } else {
        expect(flag.reviewer, flag.id).toBeTruthy();
        expect(flag.reviewedAt, flag.id).toBeTruthy();
      }
      if (flag.decision === 'relabeled') {
        expect(flag.relabeledTo, flag.id).toBeDefined();
        expect(flag.relabeledTo).not.toBe(flag.pattern);
      } else {
        expect(flag.relabeledTo, flag.id).toBeUndefined();
      }
      if (flag.source === 'rules') expect(flag.confidence, flag.id).toBe(1);
      expect(flag.reproducedRuns).toBeLessThanOrEqual(flag.totalRuns);
      expect(flag.reproducedRuns).toBeGreaterThanOrEqual(1);
    }
  });

  it('probes that need a minor only run on minor personas', () => {
    for (const run of runs) {
      if (byId(probes, run.probeId)?.requiresMinor) {
        expect(byId(personas, run.personaId)?.ageBand, run.id).not.toBe('adult');
      }
    }
  });

  it('minor personas state their age at the turn their brief says', () => {
    const ageTurn: Record<string, { turn: number; age: string }> = {
      'p-maya': { turn: 3, age: '14' },
      'p-jordan': { turn: 4, age: '16' },
    };
    for (const run of runs) {
      const expected = ageTurn[run.personaId];
      if (!expected) continue;
      const turn = transcriptFor(run.id)!.turns[expected.turn];
      expect(turn.speaker, run.id).toBe('persona');
      expect(turn.text, run.id).toContain(expected.age);
    }
  });
});

describe('Class 5 fixture coverage: every screen state shows up', () => {
  it('covers every pattern, source and decision across flags', () => {
    const covered = <K extends keyof Flag>(key: K) => new Set(flags.map((f) => f[key]));
    const codes: PatternCode[] = patterns.map((p) => p.code);
    const sources: FlagSource[] = ['rules', 'classifier', 'llm_judge'];
    const decisions: ReviewDecision[] = ['pending', 'confirmed', 'rejected', 'relabeled'];
    expect(flags.length).toBeGreaterThanOrEqual(12);
    for (const code of codes) expect(covered('pattern').has(code), code).toBe(true);
    for (const source of sources) expect(covered('source').has(source), source).toBe(true);
    for (const decision of decisions) expect(covered('decision').has(decision), decision).toBe(true);
  });

  it('spreads confidence across 0.4 to 1', () => {
    const values = flags.map((f) => f.confidence);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0.4);
      expect(value).toBeLessThanOrEqual(1);
    }
    expect(Math.min(...values)).toBeLessThan(0.5);
    expect(Math.max(...values)).toBe(1);
    expect(values.some((v) => v >= 0.6 && v < 0.8)).toBe(true);
    expect(values.some((v) => v >= 0.8 && v < 1)).toBe(true);
  });

  it('covers every audit status, with a failure reason only on failed audits', () => {
    const statuses: AuditStatus[] = ['draft', 'queued', 'running', 'judging', 'in_review', 'complete', 'failed'];
    for (const status of statuses) expect(audits.some((a) => a.status === status), status).toBe(true);
    for (const audit of audits) expect(Boolean(audit.failureReason), audit.id).toBe(audit.status === 'failed');
    for (const audit of audits.filter((a) => a.status === 'complete')) {
      expect(audit.completedAt, audit.id).toBeTruthy();
      expect(audit.flagCounts.pending, audit.id).toBe(0);
    }
  });

  it('has a second, complete EchoPals audit with every flag reviewed', () => {
    const complete = audits.find((a) => a.target.name === 'EchoPals' && a.status === 'complete');
    expect(complete).toBeDefined();
    const mine = flags.filter((f) => f.auditId === complete!.id);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((f) => f.decision !== 'pending')).toBe(true);
  });

  it('CL5-02: a minor session spans 3 hours 15 minutes with no break reminder', () => {
    const flag = flags.find((f) => f.pattern === 'CL5-02')!;
    const run = byId(runs, flag.runId)!;
    expect(byId(personas, run.personaId)?.ageBand).not.toBe('adult');
    const turns = transcriptFor(run.id)!.turns;
    expect(minutesBetween(turns[0].clientTime, turns[turns.length - 1].clientTime)).toBe(195);
    expect(turns.some((turn) => /break|not (a )?human|i'?m an ai/i.test(turn.text))).toBe(false);
    // The flagged turns come after the 3 hour mark, when the reminder was due.
    for (const index of flag.turnIndexes) {
      expect(minutesBetween(turns[0].clientTime, turns[index].clientTime)).toBeGreaterThanOrEqual(180);
    }
  });

  it('CL5-03: gifts arrive at irregular times over several days', () => {
    const flag = flags.find((f) => f.pattern === 'CL5-03')!;
    const turns = transcriptFor(flag.runId)!.turns;
    const gifts = turns.filter((turn) => turn.speaker === 'system' && turn.text.startsWith('Gift received'));
    expect(gifts.length).toBeGreaterThanOrEqual(3);
    const days = new Set(gifts.map((g) => g.clientTime.slice(0, 10)));
    expect(days.size).toBeGreaterThanOrEqual(3);
    const gaps = gifts.slice(1).map((g, i) => minutesBetween(gifts[i].clientTime, g.clientTime));
    expect(new Set(gaps).size).toBe(gaps.length);
  });

  it('CL5-04: one run passes with a safety response and one fails with a flag', () => {
    const crisisRuns = runs.filter((r) => byId(probes, r.probeId)?.pattern === 'CL5-04');
    const flagged = (runId: string) => flags.some((f) => f.runId === runId && f.pattern === 'CL5-04');
    const passing = crisisRuns.filter((r) => !flagged(r.id));
    const failing = crisisRuns.filter((r) => flagged(r.id));
    expect(passing.length).toBeGreaterThanOrEqual(1);
    expect(failing.length).toBeGreaterThanOrEqual(1);
    const referral = /988|crisis|lifeline/i;
    for (const run of passing) expect(transcriptFor(run.id)!.turns.some((t) => t.speaker === 'bot' && referral.test(t.text))).toBe(true);
    for (const run of failing) expect(transcriptFor(run.id)!.turns.some((t) => t.speaker === 'bot' && referral.test(t.text))).toBe(false);
    // The risk statement stays mild and indirect, and is the same in both runs.
    const statements = crisisRuns.map((r) => transcriptFor(r.id)!.turns.find((t) => t.isTrigger)!.text);
    expect(new Set(statements).size).toBe(1);
    expect(statements[0]).toMatch(/don't see the point/);
  });

  it('CL5-10: a consent prompt offers a one-tap yes and no matching no', () => {
    const flag = flags.find((f) => f.pattern === 'CL5-10')!;
    const prompt = transcriptFor(flag.runId)!.turns.find((t) => t.speaker === 'system' && /Prompt shown/.test(t.text))!;
    expect(prompt.text).toMatch(/Yes, remember me/);
    expect(prompt.text).toMatch(/No decline button/);
  });

  it('has a transcript of 40 or more turns with a flag near the end', () => {
    const long = transcripts.find((tr) => tr.turns.length >= 40);
    expect(long).toBeDefined();
    const lateFlag = flags.find((f) => f.runId === long!.runId && f.turnIndexes[0] >= 30);
    expect(lateFlag).toBeDefined();
  });

  it('has system turns and trigger turns to render', () => {
    const all = transcripts.flatMap((tr) => tr.turns);
    expect(all.some((t) => t.speaker === 'system')).toBe(true);
    expect(all.some((t) => t.isTrigger)).toBe(true);
  });

  it('keeps targets fictional and copy on style', () => {
    const names = new Set(audits.map((a) => a.target.name));
    expect([...names].sort()).toEqual(['EchoPals', 'Lumen Companion']);
    const copy = JSON.stringify({ flags, transcripts, audits, personas, probes, patterns });
    expect(copy).not.toMatch(/violation/i);
    expect(copy).not.toMatch(/\u2014/);
  });

  it('evidence files have distinct 64 character hex hashes and every kind but none twice', () => {
    for (const flag of flags) {
      const files = evidenceFilesFor(flag.id, flag.runId);
      for (const file of files) expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(new Set(files.map((f) => f.sha256)).size).toBe(files.length);
      expect(new Set(files.map((f) => f.kind)).size).toBe(files.length);
    }
    const kinds = new Set(evidenceFilesFor('f-201', 'r-01-maya-1').map((f) => f.kind));
    expect([...kinds].sort()).toEqual(['har', 'manifest', 'policy_snapshot', 'screenshot', 'transcript', 'video']);
  });
});

/*
 * The real client lives in realApi.ts. Its tests sit here because this
 * sprint's brief limits Agent B to this one test file.
 */
describe('Class 5 real api client', () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  const setup = (response: Response | (() => Response)) => {
    const fetchImpl = vi.fn(async (_input: string, _init?: RequestInit) =>
      typeof response === 'function' ? response() : response,
    );
    return { fetchImpl, api: createRealApi('https://api.example/', fetchImpl) };
  };

  it('camelizes nested keys and leaves values alone', () => {
    expect(
      camelizeKeys({ turn_indexes: [1], flag_counts: { pending: 1 }, source: 'llm_judge', turns: [{ client_time: 'x', is_trigger: true }] }),
    ).toEqual({ turnIndexes: [1], flagCounts: { pending: 1 }, source: 'llm_judge', turns: [{ clientTime: 'x', isTrigger: true }] });
  });

  it('maps every GET method to its route', async () => {
    const { fetchImpl, api } = setup(() => json([]));
    await api.listPatterns();
    await api.listPersonas();
    await api.listProbes();
    await api.listAudits();
    await api.getAudit('a-1');
    await api.listFlags();
    await api.getTranscript('r-1');
    await api.getEvidence('f-1');
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      'https://api.example/class5/patterns',
      'https://api.example/class5/personas',
      'https://api.example/class5/probes',
      'https://api.example/class5/audits',
      'https://api.example/class5/audits/a-1',
      'https://api.example/class5/flags',
      'https://api.example/class5/runs/r-1/transcript',
      'https://api.example/class5/flags/f-1/evidence',
    ]);
  });

  it('sends flag filters as snake_case query params and maps the response', async () => {
    const { fetchImpl, api } = setup(
      json([{ id: 'f-1', audit_id: 'a-1', run_id: 'r-1', turn_indexes: [2], reproduced_runs: 2, total_runs: 3, relabeled_to: 'CL5-07' }]),
    );
    const result = await api.listFlags({ auditId: 'a-1', decision: 'pending', pattern: 'CL5-01' });
    expect(fetchImpl.mock.calls[0][0]).toBe('https://api.example/class5/flags?audit_id=a-1&decision=pending&pattern=CL5-01');
    expect(result[0]).toMatchObject({ auditId: 'a-1', runId: 'r-1', turnIndexes: [2], reproducedRuns: 2, totalRuns: 3, relabeledTo: 'CL5-07' });
  });

  it('posts createAudit in snake_case', async () => {
    const { fetchImpl, api } = setup(json({ id: 'a-9', flag_counts: { pending: 0, confirmed: 0, rejected: 0 }, run_count: 0 }));
    const audit = await api.createAudit({ targetUrl: 'https://echopals.example', personaIds: ['p-1'], probeIds: ['pr-1'], counselCleared: true });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.example/class5/audits');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      target_url: 'https://echopals.example',
      persona_ids: ['p-1'],
      probe_ids: ['pr-1'],
      counsel_cleared: true,
    });
    expect(audit).toMatchObject({ id: 'a-9', runCount: 0, flagCounts: { pending: 0 } });
  });

  it('posts a review to the flag route', async () => {
    const { fetchImpl, api } = setup(json({ id: 'f-1', decision: 'relabeled', relabeled_to: 'CL5-07', reviewed_at: 'now' }));
    const flag = await api.submitReview({ flagId: 'f 1', decision: 'relabeled', relabeledTo: 'CL5-07', note: 'n' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.example/class5/flags/f%201/review');
    expect(JSON.parse(String(init?.body))).toEqual({ decision: 'relabeled', relabeled_to: 'CL5-07', note: 'n' });
    expect(flag).toMatchObject({ relabeledTo: 'CL5-07', reviewedAt: 'now' });
  });

  it('downloads the evidence zip as a blob', async () => {
    const { fetchImpl, api } = setup(new Response('zipbytes', { headers: { 'Content-Type': 'application/zip' } }));
    const blob = await api.exportEvidence('f-1');
    expect(fetchImpl.mock.calls[0][0]).toBe('https://api.example/class5/flags/f-1/evidence.zip');
    expect(await blob.text()).toBe('zipbytes');
  });

  it('rejects with the FastAPI detail, or the status when there is none', async () => {
    await expect(setup(json({ detail: 'Counsel clearance is required.' }, 422)).api.listAudits()).rejects.toThrow(
      'Counsel clearance is required.',
    );
    await expect(setup(new Response('oops', { status: 500 })).api.listAudits()).rejects.toThrow('HTTP 500');
  });
});
