import "server-only";
import { randomUUID } from "crypto";
import { listRecentMessages, listUpcomingEvents } from "@/lib/google";
import { analyzeMessage, computeRisk } from "@/lib/agents/sentinel";
import { deadlineExistsBySource, upsertDeadline } from "@/lib/firestore";
import type { CalEvent, Deadline, RecentMessage } from "@/lib/types";

/** Extract a bare email address from a "Name <addr>" header. */
export function parseEmail(from: string): string {
  const m = from.match(/<([^>]+)>/);
  if (m) return m[1];
  return from.includes("@") ? from.trim() : "";
}

/**
 * Scan a user's recent mail with Sentinel, persist newly-detected deadlines,
 * and return them. Dedupes by source message id.
 */
export async function scanUser(
  email: string,
  accessToken: string,
  max = 12,
): Promise<Deadline[]> {
  const nowISO = new Date().toISOString();

  let events: CalEvent[] = [];
  try {
    events = await listUpcomingEvents(accessToken);
  } catch {
    events = [];
  }
  const congestion = (iso: string | null) =>
    iso ? events.filter((e) => (e.start || "").slice(0, 10) === iso.slice(0, 10)).length : 0;

  const messages: RecentMessage[] = await listRecentMessages(accessToken, max);
  const created: Deadline[] = [];

  for (const m of messages) {
    const existing = await deadlineExistsBySource(email, m.id).catch(() => null);
    if (existing) continue;

    let s;
    try {
      s = await analyzeMessage(m, nowISO);
    } catch {
      continue;
    }
    if (!s.isCommitment || s.confidence < 0.5) continue;

    const d: Deadline = {
      id: randomUUID(),
      userEmail: email,
      source: "email",
      sourceId: m.id,
      title: s.title,
      text: m.body,
      dueAt: s.dueAt,
      counterparty: s.counterparty,
      replyTo: parseEmail(m.from),
      threadId: m.threadId,
      deliverableType: s.deliverableType,
      riskScore: computeRisk(s.dueAt, congestion(s.dueAt)),
      status: "detected",
      createdAt: Date.now(),
    };
    try {
      await upsertDeadline(d);
      created.push(d);
    } catch {
      /* ignore individual persist failures */
    }
  }
  return created;
}
