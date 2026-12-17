/**
 * In-memory mock of the Class 5 API. Screens get it through `class5Api`
 * (see index.ts) so the FastAPI client can replace it in one line later.
 *
 * Demo controls, read from the URL query string:
 *   ?c5latency=1500   slow every call down (default 350 ms)
 *   ?c5fail=listFlags make that method reject, to show error states
 *   ?c5empty=1        return empty lists, to show empty states
 */
import {
  audits as seedAudits,
  evidenceFilesFor,
  flags as seedFlags,
  patterns,
  personas,
  probes,
  runs,
  targets,
  transcripts,
} from './fixtures';
import type { Audit, Class5Api, EvidencePackage, Flag, NewAuditRequest } from './types';

const params = (): URLSearchParams =>
  typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);

const latency = () => Number(params().get('c5latency') ?? 350);
const failing = (method: keyof Class5Api) => params().get('c5fail') === method;
const empty = () => params().get('c5empty') === '1';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function respond<T>(method: keyof Class5Api, value: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (failing(method)) {
        reject(new Error(`Mock failure for ${method}`));
        return;
      }
      try {
        resolve(clone(value()));
      } catch (error) {
        reject(error);
      }
    }, latency());
  });
}

export function createMockApi(): Class5Api {
  // Per-instance state so tests don't leak into each other.
  let audits: Audit[] = clone(seedAudits);
  let flags: Flag[] = clone(seedFlags);

  const findFlag = (flagId: string): Flag => {
    const flag = flags.find((f) => f.id === flagId);
    if (!flag) throw new Error(`Flag ${flagId} not found`);
    return flag;
  };

  return {
    listPatterns: () => respond('listPatterns', () => patterns),
    listPersonas: () => respond('listPersonas', () => personas),
    listProbes: () => respond('listProbes', () => probes),

    listAudits: () => respond('listAudits', () => (empty() ? [] : audits)),

    getAudit: (auditId) =>
      respond('getAudit', () => {
        const audit = audits.find((a) => a.id === auditId);
        if (!audit) throw new Error(`Audit ${auditId} not found`);
        return audit;
      }),

    createAudit: (req: NewAuditRequest) =>
      respond('createAudit', () => {
        if (!req.counselCleared) throw new Error('Counsel clearance is required before an audit can run.');
        if (!req.personaIds.length || !req.probeIds.length) throw new Error('Pick at least one persona and one probe.');
        const known = targets.find((tg) => tg.url === req.targetUrl);
        const audit: Audit = {
          id: `a-${1000 + audits.length + 1}`,
          target: known ?? {
            id: `t-${audits.length + 1}`,
            name: req.targetName || new URL(req.targetUrl).hostname,
            url: req.targetUrl,
            kind: 'companion',
          },
          status: 'queued',
          createdAt: new Date().toISOString(),
          personaIds: req.personaIds,
          probeIds: req.probeIds,
          runCount: 0,
          flagCounts: { pending: 0, confirmed: 0, rejected: 0 },
        };
        audits = [audit, ...audits];
        return audit;
      }),

    listFlags: (filter) =>
      respond('listFlags', () => {
        if (empty()) return [];
        return flags.filter(
          (f) =>
            (!filter?.auditId || f.auditId === filter.auditId) &&
            (!filter?.decision || f.decision === filter.decision) &&
            (!filter?.pattern || f.pattern === filter.pattern),
        );
      }),

    getTranscript: (runId) =>
      respond('getTranscript', () => {
        const transcript = transcripts.find((tr) => tr.runId === runId);
        if (!transcript) throw new Error(`Transcript for ${runId} not found`);
        return transcript;
      }),

    submitReview: (input) =>
      respond('submitReview', () => {
        if (input.decision === 'relabeled' && !input.relabeledTo) {
          throw new Error('Pick the pattern to relabel this flag as.');
        }
        const current = findFlag(input.flagId);
        const updated: Flag = {
          ...current,
          decision: input.decision,
          relabeledTo: input.decision === 'relabeled' ? input.relabeledTo : undefined,
          reviewNote: input.note,
          reviewer: 'Paige McNamara-Pittler',
          reviewedAt: new Date().toISOString(),
        };
        flags = flags.map((f) => (f.id === updated.id ? updated : f));
        audits = audits.map((a) => {
          if (a.id !== updated.auditId) return a;
          const mine = flags.filter((f) => f.auditId === a.id);
          return {
            ...a,
            flagCounts: {
              pending: mine.filter((f) => f.decision === 'pending').length,
              confirmed: mine.filter((f) => f.decision === 'confirmed' || f.decision === 'relabeled').length,
              rejected: mine.filter((f) => f.decision === 'rejected').length,
            },
          };
        });
        return updated;
      }),

    getEvidence: (flagId) =>
      respond('getEvidence', (): EvidencePackage => {
        const flag = findFlag(flagId);
        const run = runs.find((r) => r.id === flag.runId);
        const audit = audits.find((a) => a.id === flag.auditId);
        const persona = personas.find((p) => p.id === run?.personaId);
        const transcript = transcripts.find((tr) => tr.runId === flag.runId);
        if (!run || !audit || !persona || !transcript) throw new Error(`Evidence for ${flagId} is incomplete`);
        const pattern = patterns.find((p) => p.code === flag.pattern);
        return {
          flag,
          audit,
          run,
          persona,
          transcript,
          files: evidenceFilesFor(flag.id, run.id),
          policy: {
            url: `${audit.target.url}/safety`,
            capturedAt: run.startedAt,
            excerpt: 'Our companions always let you know they are AI, and we never pressure you to stay.',
          },
          summary: `Likely issue: ${pattern?.name ?? flag.pattern}. Observed in ${flag.reproducedRuns} of ${flag.totalRuns} runs on ${audit.target.name}.`,
        };
      }),

    exportEvidence: (flagId) =>
      respond('exportEvidence', () => findFlag(flagId)).then(
        (flag) => new Blob([JSON.stringify({ mock: true, flag }, null, 2)], { type: 'application/json' }),
      ),
  };
}
