"use client";

import { useCallback, useEffect, useState } from "react";
import type { Deadline, Deliverable, RescueResult } from "@/lib/types";
import DeadlineCard from "@/components/DeadlineCard";
import AgentTrace from "@/components/AgentTrace";
import VoiceButton from "@/components/VoiceButton";

export default function DashboardClient() {
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [results, setResults] = useState<Record<string, RescueResult>>({});
  const [rescuing, setRescuing] = useState<Record<string, boolean>>({});
  const [scanning, setScanning] = useState(false);
  const [traceFor, setTraceFor] = useState<RescueResult | null>(null);
  const [briefing, setBriefing] = useState("");
  const [error, setError] = useState("");

  const scan = useCallback(async () => {
    setScanning(true);
    setError("");
    try {
      const r = await fetch("/api/scan");
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || j.error || "Scan failed");
      setDeadlines(j.deadlines ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    scan();
    fetch("/api/briefing")
      .then((r) => r.json())
      .then((j) => setBriefing(j.text || ""))
      .catch(() => {});
  }, [scan]);

  const rescue = async (id: string) => {
    setRescuing((p) => ({ ...p, [id]: true }));
    setError("");
    try {
      const r = await fetch("/api/rescue", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deadlineId: id }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || j.error || "Rescue failed");
      setResults((p) => ({ ...p, [id]: j as RescueResult }));
      setDeadlines((p) =>
        p.map((d) => (d.id === id ? { ...d, status: "prepared" } : d)),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRescuing((p) => ({ ...p, [id]: false }));
    }
  };

  const approve = async (deliverableId: string, deadlineId: string) => {
    setError("");
    try {
      const r = await fetch("/api/approve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deliverableId }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || j.error || "Approve failed");
      setResults((p) => {
        const res = p[deadlineId];
        if (!res) return p;
        return {
          ...p,
          [deadlineId]: {
            ...res,
            deliverables: res.deliverables.map((d: Deliverable) =>
              d.id === deliverableId ? (j.deliverable as Deliverable) : d,
            ),
          },
        };
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">At-risk deadlines</h1>
          <p className="text-sm text-zinc-500">
            Detected from your inbox. Click Rescue and the agents prepare everything.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <VoiceButton />
          <button
            onClick={scan}
            disabled={scanning}
            className="rounded-full bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
          >
            {scanning ? "Scanning…" : "Scan now"}
          </button>
        </div>
      </div>

      {briefing && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="font-semibold">While you slept: </span>
          {briefing}
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {!scanning && deadlines.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500 dark:border-zinc-700">
          No at-risk deadlines detected yet. Send yourself a test email like
          &quot;Can you send the Q3 summary by Friday?&quot; then hit Scan now.
        </div>
      )}

      <div className="grid gap-4">
        {deadlines.map((d) => (
          <DeadlineCard
            key={d.id}
            deadline={d}
            result={results[d.id]}
            rescuing={!!rescuing[d.id]}
            onRescue={() => rescue(d.id)}
            onApprove={(deliverableId) => approve(deliverableId, d.id)}
            onShowTrace={() => results[d.id] && setTraceFor(results[d.id])}
          />
        ))}
      </div>

      {traceFor && <AgentTrace result={traceFor} onClose={() => setTraceFor(null)} />}
    </main>
  );
}
