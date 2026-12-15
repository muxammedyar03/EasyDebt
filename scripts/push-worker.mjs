import { setTimeout } from "node:timers/promises";

const secret = process.env.CRON_SECRET;
if (!secret) throw new Error("CRON_SECRET is required for the app worker");
const baseUrl = (process.env.WORKER_APP_URL || "http://app:3000").replace(/\/$/, "");
const jobs = [
  { name: "push-deliveries", path: "/api/cron/push-deliveries", method: "POST", interval: 10_000 },
  { name: "telegram", path: "/api/cron/telegram", method: "POST", interval: 15_000 },
  { name: "payment-reminders", path: "/api/cron/payment-reminders", method: "GET", interval: 60_000 },
  { name: "check-overdue", path: "/api/cron/check-overdue", method: "GET", interval: 60 * 60_000 },
  { name: "hosting-reminder", path: "/api/cron/hosting-reminder", method: "GET", interval: 60 * 60_000 },
  { name: "company-daily-snapshot", path: "/api/cron/company-daily-snapshot", method: "GET", interval: 24 * 60 * 60_000 },
].map((job) => ({ ...job, nextAt: 0 }));

async function run(job) {
  job.nextAt = Date.now() + job.interval;
  try {
    const response = await fetch(`${baseUrl}${job.path}`, {
      method: job.method,
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(55_000),
    });
    const body = await response.text();
    if (!response.ok) console.error(`[app-worker/${job.name}] HTTP ${response.status}: ${body.slice(0, 400)}`);
  } catch (error) {
    console.error(`[app-worker/${job.name}] Request failed:`, error instanceof Error ? error.message : error);
  }
}

for (;;) {
  const now = Date.now();
  for (const job of jobs) {
    if (job.nextAt <= now) await run(job);
  }
  await setTimeout(10_000);
}
