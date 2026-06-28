import "server-only";
import { genJSON, Type } from "@/lib/gemini";
import type { RecentMessage, SentinelResult } from "@/lib/types";

const SYSTEM = `You are Sentinel, the monitoring agent in a deadline-rescue system.
Read ONE email and decide whether it implies a commitment or deadline that the
RECIPIENT now owes someone (e.g. "can you send X by Friday?", "please review by EOD",
an assignment, an RSVP, a bill to pay). Ignore newsletters, promotions, receipts,
and pure FYI messages.
Extract: a concise actionable title; the due date/time as ISO 8601 if stated or
clearly implied (else null); the deliverable type; the counterparty; a one-sentence
summary; and your confidence 0..1. Output strict JSON matching the schema.`;

const schema = {
  type: Type.OBJECT,
  properties: {
    isCommitment: { type: Type.BOOLEAN },
    title: { type: Type.STRING },
    dueAt: { type: Type.STRING, nullable: true },
    deliverableType: {
      type: Type.STRING,
      enum: ["email", "doc", "event", "task", "mixed"],
    },
    counterparty: { type: Type.STRING },
    summary: { type: Type.STRING },
    confidence: { type: Type.NUMBER },
  },
  required: [
    "isCommitment",
    "title",
    "deliverableType",
    "counterparty",
    "summary",
    "confidence",
  ],
};

export async function analyzeMessage(
  msg: RecentMessage,
  nowISO: string,
): Promise<SentinelResult> {
  const user = `Today is ${nowISO}.
From: ${msg.from}
Date: ${msg.date}
Subject: ${msg.subject}
Body:
${msg.body}`;
  return genJSON<SentinelResult>({ system: SYSTEM, user, schema });
}

/** Deterministic miss-risk score (0..100): proximity x no-progress x congestion. */
export function computeRisk(dueAt: string | null, congestionCount: number): number {
  let proximity = 0.4; // unknown due date -> moderate
  if (dueAt) {
    const hrs = (new Date(dueAt).getTime() - Date.now()) / 3.6e6;
    proximity = hrs < 0 ? 1 : Math.max(0, Math.min(1, 1 - hrs / 168)); // 1-week window
  }
  const congestion = Math.max(0, Math.min(1, congestionCount / 5));
  const noProgress = 1; // freshly detected => assume nothing done
  const score = 0.6 * proximity + 0.2 * noProgress + 0.2 * congestion;
  return Math.round(score * 100);
}
