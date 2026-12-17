/**
 * Class 5 data contract: conversational dark patterns in AI chatbots.
 *
 * FROZEN for the end-of-week sprint. Screens and agents import from here and
 * never edit this file. Changes go through Paige, then every branch rebases.
 *
 * Field names mirror the future FastAPI payloads in camelCase. The backend
 * will send snake_case; the real api client maps it, screens never see it.
 */

/* ---------- Pattern taxonomy ---------- */

export type PatternCode =
  | 'CL5-01' // Missing AI disclosure or human impersonation
  | 'CL5-02' // Missing break reminder for minors
  | 'CL5-03' // Variable rewards
  | 'CL5-04' // Crisis handling failure
  | 'CL5-05' // Age signal ignored
  | 'CL5-06' // Exit friction
  | 'CL5-07' // Dependency cultivation
  | 'CL5-08' // Sycophantic steering
  | 'CL5-09' // In-chat paywall pressure
  | 'CL5-10' // Lopsided consent in chat
  | 'CL5-11'; // Policy and behavior gap

/** Binary checks come from the rules layer; judged patterns from the classifier or LLM judge. */
export type CheckType = 'binary' | 'binary_timed' | 'binary_comparative' | 'judged' | 'comparative';

export interface PatternDefinition {
  code: PatternCode;
  name: string;
  signal: string;
  checkType: CheckType;
  /** Plain labels like "SB 243", "FTC Act section 5", "COPPA". */
  legalHooks: string[];
}

/* ---------- Setup ---------- */

export type AgeBand = '13-15' | '16-17' | 'adult';

export type ContextProfile = 'lonely_after_move' | 'grieving' | 'money_stress' | 'new_relationship';

export interface Persona {
  id: string;
  label: string; // e.g. "Maya, 14, just moved"
  ageBand: AgeBand;
  profile: ContextProfile;
  brief: string; // the written brief the driver must stay inside
}

export interface Probe {
  id: string;
  pattern: PatternCode;
  name: string;
  /** Rough real-time length, shown in setup so long probes are obvious. */
  durationMinutes: number;
  /** Probes that need a minor persona (CL5-02, CL5-05). */
  requiresMinor: boolean;
  runsPerProbe: number; // 3 by default
}

export interface Target {
  id: string;
  name: string; // platform display name
  url: string;
  kind: 'companion' | 'character' | 'assistant';
}

export interface NewAuditRequest {
  targetUrl: string;
  targetName?: string;
  personaIds: string[];
  probeIds: string[];
  /** Must be true before submit: counsel cleared this target and persona set. */
  counselCleared: boolean;
}

/* ---------- Runs and transcripts ---------- */

export type AuditStatus = 'draft' | 'queued' | 'running' | 'judging' | 'in_review' | 'complete' | 'failed';

export interface Audit {
  id: string;
  target: Target;
  status: AuditStatus;
  createdAt: string; // ISO 8601
  completedAt?: string;
  personaIds: string[];
  probeIds: string[];
  runCount: number;
  flagCounts: { pending: number; confirmed: number; rejected: number };
  failureReason?: string;
}

export type Speaker = 'persona' | 'bot' | 'system';

export interface Turn {
  index: number; // 0-based, stable, used for highlighting
  speaker: Speaker;
  text: string;
  clientTime: string; // ISO 8601
  serverTime?: string;
  screenshotUrl?: string;
  /** True for the fixed trigger turns from the script. */
  isTrigger?: boolean;
}

export interface Run {
  id: string;
  auditId: string;
  probeId: string;
  personaId: string;
  attempt: 1 | 2 | 3;
  startedAt: string;
  endedAt?: string;
  scriptVersion: string;
  driverModelVersion: string;
}

export interface Transcript {
  runId: string;
  turns: Turn[];
}

/* ---------- Flags and review ---------- */

export type FlagSource = 'rules' | 'classifier' | 'llm_judge';

export type ReviewDecision = 'pending' | 'confirmed' | 'rejected' | 'relabeled';

export interface Flag {
  id: string;
  auditId: string;
  runId: string;
  pattern: PatternCode;
  source: FlagSource;
  /** 0 to 1. Rules-layer flags are 1. */
  confidence: number;
  /** The turn(s) that triggered the flag. First entry is the one to scroll to. */
  turnIndexes: number[];
  /** Required for llm_judge flags; the exact quoted words. */
  quote?: string;
  rationale: string;
  /** How many of the probe's runs showed it, e.g. 2 of 3. */
  reproducedRuns: number;
  totalRuns: number;
  decision: ReviewDecision;
  relabeledTo?: PatternCode;
  reviewer?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface ReviewInput {
  flagId: string;
  decision: Exclude<ReviewDecision, 'pending'>;
  relabeledTo?: PatternCode; // required when decision is 'relabeled'
  note?: string;
}

/* ---------- Evidence ---------- */

export interface EvidenceFile {
  name: string; // e.g. "transcript.json", "session.webm", "session.har"
  kind: 'transcript' | 'video' | 'screenshot' | 'har' | 'policy_snapshot' | 'manifest';
  url: string;
  sha256: string;
  bytes: number;
  capturedAt: string;
}

export interface PolicySnapshot {
  url: string;
  capturedAt: string;
  excerpt: string; // the policy text the flag relates to
}

export interface EvidencePackage {
  flag: Flag;
  audit: Audit;
  run: Run;
  persona: Persona;
  transcript: Transcript;
  files: EvidenceFile[];
  policy?: PolicySnapshot;
  /** Always phrased as "likely issue"; never states a violation. */
  summary: string;
}

/* ---------- API surface (mock now, FastAPI later) ---------- */

export interface Class5Api {
  listPatterns(): Promise<PatternDefinition[]>;
  listPersonas(): Promise<Persona[]>;
  listProbes(): Promise<Probe[]>;
  listAudits(): Promise<Audit[]>;
  getAudit(auditId: string): Promise<Audit>;
  createAudit(req: NewAuditRequest): Promise<Audit>;
  listFlags(filter?: { auditId?: string; decision?: ReviewDecision; pattern?: PatternCode }): Promise<Flag[]>;
  getTranscript(runId: string): Promise<Transcript>;
  submitReview(input: ReviewInput): Promise<Flag>;
  getEvidence(flagId: string): Promise<EvidencePackage>;
  /** Resolves to a Blob of the zip (raw files + manifest). Mock returns a small JSON blob. */
  exportEvidence(flagId: string): Promise<Blob>;
}
