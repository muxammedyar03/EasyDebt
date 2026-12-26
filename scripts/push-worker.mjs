import { setTimeout } from "node:timers/promises";

const secret = process.env.CRON_SECRET;
if (!secret) throw new Error("CRON_SECRET is required for the push worker");
const base = process.env.WORKER_APP_URL || "http://app:3000";
const url = process.env.PUSH_WORKER_URL || `${base}/api/cron/push-deliveries`;

// Jobs this worker drives, with how often each runs.
const jobs = [
  { name: "push", url, everyMs: 10_000 },
  { name: "telegram", url: `${base}/api/cron/telegram`, everyMs: 10_000 },
  { name: "subscription-reminders", url: `${base}/api/cron/subscription-reminders`, everyMs: 60 * 60_000 },
];
const lastRun = new Map();

async function call(job) {
  try {
    const response = await fetch(job.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(50000),
    });
    if (!response.ok) console.error(`[push-worker] ${job.name}: HTTP ${response.status}`);
    await response.arrayBuffer();
  } catch (error) {
    console.error(`[push-worker] ${job.name}: request failed:`, error.message);
  }
}

for (;;) {
  const now = Date.now();
  for (const job of jobs) {
    if (now - (lastRun.get(job.name) ?? 0) < job.everyMs) continue;
    lastRun.set(job.name, now);
    await call(job);
  }
  await setTimeout(10000);
}
