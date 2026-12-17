/**
 * Class 5 client for the future FastAPI routes. NOT wired in yet: index.ts
 * still exports the mock. When the backend ships, swap createMockApi() for
 * createRealApi() there.
 *
 * The backend speaks snake_case. This client converts every response to the
 * camelCase contract in types.ts, and request bodies back to snake_case, so
 * screens never see the wire format.
 */
import type {
  Audit,
  Class5Api,
  EvidencePackage,
  Flag,
  NewAuditRequest,
  PatternDefinition,
  Persona,
  Probe,
  ReviewInput,
  Transcript,
} from './types';

/** Same lookup as src/services/apiClient.ts. */
const DEFAULT_BASE_URL =
  (import.meta as { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL || 'http://localhost:8000';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const snakeToCamel = (key: string): string => key.replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());

/**
 * Converts object keys from snake_case to camelCase, recursively. Values are
 * left alone, so codes like "CL5-01" and enum strings like "llm_judge" pass
 * through unchanged. Safe here because no contract type uses data as a key.
 */
export function camelizeKeys<T>(value: unknown): T {
  if (Array.isArray(value)) return value.map((item) => camelizeKeys(item)) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, inner]) => [snakeToCamel(key), camelizeKeys(inner)]),
    ) as T;
  }
  return value as T;
}

/** Drops undefined fields so optional values are left out of the body. */
const compact = (body: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));

async function errorFrom(response: Response): Promise<Error> {
  const fallback = `HTTP ${response.status}`;
  try {
    const body: unknown = await response.json();
    const detail = (body as { detail?: unknown } | null)?.detail;
    return new Error(typeof detail === 'string' && detail ? detail : fallback);
  } catch {
    return new Error(fallback);
  }
}

export function createRealApi(baseUrl: string = DEFAULT_BASE_URL, fetchImpl?: FetchLike): Class5Api {
  const root = `${baseUrl.replace(/\/+$/, '')}/class5`;
  const doFetch: FetchLike = fetchImpl ?? ((input, init) => fetch(input, init));
  const id = (value: string) => encodeURIComponent(value);

  async function send(path: string, init?: RequestInit): Promise<Response> {
    const response = await doFetch(`${root}${path}`, init);
    if (!response.ok) throw await errorFrom(response);
    return response;
  }

  async function getJson<T>(path: string): Promise<T> {
    const response = await send(path, { headers: { Accept: 'application/json' } });
    return camelizeKeys<T>(await response.json());
  }

  async function postJson<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const response = await send(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(compact(body)),
    });
    return camelizeKeys<T>(await response.json());
  }

  return {
    listPatterns: () => getJson<PatternDefinition[]>('/patterns'),
    listPersonas: () => getJson<Persona[]>('/personas'),
    listProbes: () => getJson<Probe[]>('/probes'),
    listAudits: () => getJson<Audit[]>('/audits'),
    getAudit: (auditId) => getJson<Audit>(`/audits/${id(auditId)}`),

    createAudit: (req: NewAuditRequest) =>
      postJson<Audit>('/audits', {
        target_url: req.targetUrl,
        target_name: req.targetName,
        persona_ids: req.personaIds,
        probe_ids: req.probeIds,
        counsel_cleared: req.counselCleared,
      }),

    listFlags: (filter) => {
      const query = new URLSearchParams();
      if (filter?.auditId) query.set('audit_id', filter.auditId);
      if (filter?.decision) query.set('decision', filter.decision);
      if (filter?.pattern) query.set('pattern', filter.pattern);
      const qs = query.toString();
      return getJson<Flag[]>(`/flags${qs ? `?${qs}` : ''}`);
    },

    getTranscript: (runId) => getJson<Transcript>(`/runs/${id(runId)}/transcript`),

    submitReview: (input: ReviewInput) =>
      postJson<Flag>(`/flags/${id(input.flagId)}/review`, {
        decision: input.decision,
        relabeled_to: input.relabeledTo,
        note: input.note,
      }),

    getEvidence: (flagId) => getJson<EvidencePackage>(`/flags/${id(flagId)}/evidence`),

    exportEvidence: async (flagId) => {
      const response = await send(`/flags/${id(flagId)}/evidence.zip`, { headers: { Accept: 'application/zip' } });
      return response.blob();
    },
  };
}
