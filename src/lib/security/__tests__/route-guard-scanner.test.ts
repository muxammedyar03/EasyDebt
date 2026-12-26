/**
 * Static scanner: guards against routes added without auth.
 *
 * - Every src/app/api/**\/route.ts must export its HTTP handlers through
 *   withApi(...) or withSecret(...), unless it is in API_ALLOWLIST below.
 * - Every dashboard page must call requirePageAccess(...) in the page itself
 *   or in an ancestor layout, unless it is in PAGE_ALLOWLIST below.
 *
 * Adding an allowlist entry is a security decision: include the reason.
 */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../../../..");
const API_DIR = path.join(ROOT, "src/app/api");
const APP_DIR = path.join(ROOT, "src/app");
const DASHBOARD_DIR = path.join(APP_DIR, "(main)/dashboard");

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

/** API routes intentionally without withApi/withSecret (relative to src/app/api, without /route.ts). */
const API_ALLOWLIST: Record<string, string> = {
  "auth/login": "Login entry point; no session yet.",
  "auth/logout": "Must clear the cookie even when the session has already expired.",
  health: "Liveness probe.",
  version: "Public version info.",
  "desktop/download": "Public installer download.",
  "desktop/update": "Desktop updater check; public by design.",
  "push/public-key": "VAPID public key; not secret.",
  // PENDING DECISION: unauthenticated full local DB export (GET ?export=1) and import (POST).
  // Used only by the desktop sync bar. Remove this entry once it is guarded.
  sync: "PENDING DECISION - unauthenticated DB export/import, see P4 notes.",
};

/** Dashboard pages without requirePageAccess (relative to src/app). */
const PAGE_ALLOWLIST: Record<string, string> = {
  "(main)/dashboard/[...not-found]": "Catch-all that renders a 404 page; no data.",
};

const GUARD_CALL = /\brequirePageAccess\s*\(/;

function walk(dir: string, predicate: (file: string) => boolean, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

function rel(file: string, base: string) {
  return path.relative(base, file).split(path.sep).join("/");
}

describe("API route guard coverage", () => {
  const routes = walk(API_DIR, (f) => path.basename(f) === "route.ts");

  it("finds API routes", () => {
    expect(routes.length).toBeGreaterThan(50);
  });

  it.each(routes.map((f) => [rel(path.dirname(f), API_DIR), f]))("%s is guarded or allowlisted", (routeDir, file) => {
    const source = fs.readFileSync(file as string, "utf8");
    const key = routeDir as string;

    if (key in API_ALLOWLIST) {
      expect(API_ALLOWLIST[key]).toBeTruthy();
      return;
    }

    const exported = HTTP_METHODS.filter((m) =>
      new RegExp(`export\\s+(const|async\\s+function|function)\\s+${m}\\b`).test(source),
    );
    expect(exported.length).toBeGreaterThan(0);

    for (const method of exported) {
      const wrapped = new RegExp(`export\\s+const\\s+${method}\\s*=\\s*with(Api|Secret)\\s*(<[^(]*>)?\\s*\\(`).test(
        source,
      );
      expect({ key, method, wrapped }).toEqual({ key, method, wrapped: true });
    }
  });

  it("allowlist entries point at real routes", () => {
    const existing = new Set(routes.map((f) => rel(path.dirname(f), API_DIR)));
    for (const key of Object.keys(API_ALLOWLIST)) {
      expect(existing.has(key)).toBe(true);
    }
  });
});

describe("dashboard page guard coverage", () => {
  const pages = walk(DASHBOARD_DIR, (f) => path.basename(f) === "page.tsx");

  it("finds dashboard pages", () => {
    expect(pages.length).toBeGreaterThan(10);
  });

  it.each(pages.map((f) => [rel(path.dirname(f), APP_DIR), f]))(
    "%s calls requirePageAccess (page or ancestor layout)",
    (pageDir, file) => {
      const key = pageDir as string;
      if (key in PAGE_ALLOWLIST) {
        expect(PAGE_ALLOWLIST[key]).toBeTruthy();
        return;
      }

      // Collect page + layouts from the page directory up to src/app.
      const candidates: string[] = [file as string];
      let dir = path.dirname(file as string);
      while (dir.startsWith(APP_DIR) && dir !== APP_DIR) {
        const layout = path.join(dir, "layout.tsx");
        if (fs.existsSync(layout)) candidates.push(layout);
        dir = path.dirname(dir);
      }

      const covered = candidates.some((c) => GUARD_CALL.test(fs.readFileSync(c, "utf8")));
      expect(covered).toBe(true);
    },
  );
});
