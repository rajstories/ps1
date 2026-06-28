// Shared domain types for Deadline Rescue.

export type DeliverableType = "email" | "doc" | "event" | "task" | "mixed";

export interface RecentMessage {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  snippet: string;
  body: string;
  date: string;
}

export interface CalEvent {
  id: string;
  summary: string;
  start: string; // ISO
  end: string; // ISO
}

// ---- Agent outputs ----

export interface SentinelResult {
  isCommitment: boolean;
  title: string;
  dueAt: string | null; // ISO or null
  deliverableType: DeliverableType;
  counterparty: string;
  summary: string;
  confidence: number; // 0..1
}

export interface SubTask {
  title: string;
  estimatedMins: number;
  dueAt: string; // ISO
}

export interface PlanResult {
  subTasks: SubTask[];
  implementationIntentions: string[]; // "if <cue>, then <action>"
  spacedSchedule: string[]; // ISO timestamps, evenly spaced
  neededDeliverables: DeliverableType[]; // which executors to run
  outsideViewNote: string;
}

export interface EmailDraft {
  subject: string;
  body: string;
}

export interface DocDraft {
  docTitle: string;
  sections: { heading: string; body: string }[];
}

export interface ProposedSlot {
  start: string; // ISO
  end: string; // ISO
  rationale: string;
}

export interface VerifierResult {
  pass: boolean;
  issues: string[];
}

export interface CoachResult {
  type: "nudge" | "stake" | "accountability";
  message: string;
  landmark: string; // e.g. "tomorrow 9am", "Monday"
}

// ---- Persisted entities ----

export type DeadlineStatus = "detected" | "prepared" | "approved" | "done";

export interface Deadline {
  id: string;
  userEmail: string;
  source: "email" | "calendar" | "manual";
  sourceId?: string;
  title: string;
  text: string;
  dueAt: string | null;
  counterparty?: string;
  replyTo?: string; // email address to reply to (from the source message)
  threadId?: string; // gmail thread id, for threaded drafts
  deliverableType: DeliverableType;
  riskScore: number; // 0..100
  status: DeadlineStatus;
  subTasks?: SubTask[];
  implementationIntentions?: string[];
  createdAt: number;
}

export type DeliverableStatus = "prepared" | "approved" | "sent";

export interface Deliverable {
  id: string;
  deadlineId: string;
  userEmail: string;
  type: DeliverableType;
  emailDraft?: EmailDraft;
  draftId?: string; // gmail draft id
  threadId?: string;
  to?: string;
  docTitle?: string;
  docUrl?: string;
  eventDraft?: ProposedSlot;
  eventId?: string;
  taskSummary?: string;
  verifierNotes?: string[];
  status: DeliverableStatus;
  createdAt: number;
}

export interface Intervention {
  id?: string;
  deadlineId: string;
  userEmail: string;
  type: CoachResult["type"];
  message: string;
  landmark: string;
  sentAt: number;
  outcome?: string;
}

export interface TaskHistory {
  id?: string;
  userEmail: string;
  category: string;
  estimatedMins: number;
  actualMins: number;
}

// ---- Pipeline result ----

export interface AgentStep {
  agent: string;
  summary: string;
  ms: number;
}

export interface RescueResult {
  deadline: Deadline;
  plan?: PlanResult;
  deliverables: Deliverable[];
  coach?: CoachResult;
  verifier?: VerifierResult;
  trace: AgentStep[];
}
