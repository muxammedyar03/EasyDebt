import { NextRequest, NextResponse } from "next/server";
import { withApi, withSecret } from "@/lib/security/guard";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/security/permission-access";
import { requireClientId, TenantError } from "@/lib/tenant";

jest.mock("next/navigation");
jest.mock("@/lib/auth");
jest.mock("@/lib/security/permission-access");
jest.mock("@/lib/tenant", () => ({
  ...jest.requireActual("@/lib/tenant"),
  requireClientId: jest.fn(),
}));

const session = { userId: 1, username: "u", role: "ADMIN", clientId: 7 };

describe("Guard — withApi", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getSession).mockResolvedValue(session as never);
    jest.mocked(hasPermission).mockResolvedValue(true);
    jest.mocked(requireClientId).mockReturnValue(7);
  });

  it("returns 401 without a session and never runs the handler", async () => {
    jest.mocked(getSession).mockResolvedValue(null);
    const handler = jest.fn();
    const res = await withApi({ permission: "debts.edit" }, handler)(new NextRequest("http://x/api"));
    expect(res.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns 403 when the permission is missing", async () => {
    jest.mocked(hasPermission).mockResolvedValue(false);
    const handler = jest.fn();
    const res = await withApi({ permission: "debts.edit" }, handler)(new NextRequest("http://x/api"));
    expect(res.status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns the tenant error status (403) when the session has no tenant", async () => {
    jest.mocked(requireClientId).mockImplementation(() => {
      throw new TenantError();
    });
    const handler = jest.fn();
    const res = await withApi({ permission: null }, handler)(new NextRequest("http://x/api"));
    expect(res.status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it("passes session, clientId and the route params promise to the handler", async () => {
    const params = Promise.resolve({ id: "5" });
    const handler = jest.fn().mockResolvedValue(new NextResponse("ok", { status: 201 }));
    const req = new NextRequest("http://x/api");
    const res = await withApi<{ id: string }>({ permission: "debts.edit" }, handler)(req, { params });
    expect(res.status).toBe(201);
    expect(handler).toHaveBeenCalledWith(req, { session, clientId: 7, params });
  });

  it("skips the permission check when permission is null", async () => {
    await withApi(
      { permission: null },
      jest.fn().mockResolvedValue(new NextResponse("ok")),
    )(new NextRequest("http://x/api"));
    expect(hasPermission).not.toHaveBeenCalled();
  });
});

describe("Guard — withSecret", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(process.env, "NODE_ENV", {
      value: "production",
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(process.env, "NODE_ENV", {
      value: originalNodeEnv,
      writable: true,
      configurable: true,
    });
  });

  describe("development mode", () => {
    it("calls handler without checking secret in development", async () => {
      Object.defineProperty(process.env, "NODE_ENV", {
        value: "development",
        writable: true,
        configurable: true,
      });
      delete process.env.CRON_SECRET;

      const handler = jest.fn().mockResolvedValue(new NextResponse("OK"));
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET" });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(handler).toHaveBeenCalled();
      expect(result.status).toBe(200);
    });
  });

  describe("production mode - configuration", () => {
    beforeEach(() => {
      Object.defineProperty(process.env, "NODE_ENV", {
        value: "production",
        writable: true,
        configurable: true,
      });
    });

    it("returns 500 when secret environment variable is not set", async () => {
      delete process.env.CRON_SECRET;

      const handler = jest.fn();
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET" });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(result.status).toBe(500);
      expect(handler).not.toHaveBeenCalled();
      expect(await result.json()).toEqual({ error: "Server configuration error" });
    });
  });

  describe("production mode - authentication", () => {
    beforeEach(() => {
      Object.defineProperty(process.env, "NODE_ENV", {
        value: "production",
        writable: true,
        configurable: true,
      });
      process.env.CRON_SECRET = "my-cron-secret-key-must-be-long";
    });

    it("returns 401 when authorization header is missing", async () => {
      const handler = jest.fn();
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET" });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(result.status).toBe(401);
      expect(handler).not.toHaveBeenCalled();
      expect(await result.json()).toEqual({ error: "Unauthorized - missing authorization header" });
    });

    it("returns 401 when authorization header value is incorrect", async () => {
      const handler = jest.fn();
      const headers = new Headers();
      headers.set("authorization", "Bearer wrong-secret-value-here");
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET", headers });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(result.status).toBe(401);
      expect(handler).not.toHaveBeenCalled();
    });

    it("returns 401 when authorization header length does not match secret (timing-safe)", async () => {
      const handler = jest.fn();
      const headers = new Headers();
      headers.set("authorization", "Bearer short");
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET", headers });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(result.status).toBe(401);
      expect(handler).not.toHaveBeenCalled();
    });

    it("calls handler when authorization header matches secret exactly", async () => {
      const handler = jest.fn().mockResolvedValue(new NextResponse("Success"));
      const headers = new Headers();
      headers.set("authorization", "Bearer my-cron-secret-key-must-be-long");
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET", headers });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(handler).toHaveBeenCalledWith(req, undefined);
      expect(result.status).toBe(200);
    });

    it("strips Bearer prefix from authorization header correctly", async () => {
      const handler = jest.fn().mockResolvedValue(new NextResponse("Success"));
      const headers = new Headers();
      headers.set("authorization", "Bearer my-cron-secret-key-must-be-long");
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET", headers });

      const wrapped = withSecret("CRON_SECRET", handler);
      await wrapped(req);

      expect(handler).toHaveBeenCalled();
    });

    it("passes context parameters to handler", async () => {
      const handler = jest.fn().mockResolvedValue(new NextResponse("Success"));
      const headers = new Headers();
      headers.set("authorization", "Bearer my-cron-secret-key-must-be-long");
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET", headers });
      const routeCtx = { params: Promise.resolve({ jobId: "123" }) };

      const wrapped = withSecret("CRON_SECRET", handler);
      await wrapped(req, routeCtx);

      expect(handler).toHaveBeenCalledWith(req, routeCtx);
    });

    it("returns 401 on malformed authorization header", async () => {
      const handler = jest.fn();
      const headers = new Headers();
      headers.set("authorization", "InvalidFormat");
      const req = new NextRequest("http://localhost:3000/api/cron", { method: "GET", headers });

      const wrapped = withSecret("CRON_SECRET", handler);
      const result = await wrapped(req);

      expect(result.status).toBe(401);
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("different secret environment variables", () => {
    it("works with MIGRATION_SECRET", async () => {
      Object.defineProperty(process.env, "NODE_ENV", {
        value: "production",
        writable: true,
        configurable: true,
      });
      process.env.MIGRATION_SECRET = "migration-secret-key-32-chars";

      const handler = jest.fn().mockResolvedValue(new NextResponse("Success"));
      const headers = new Headers();
      headers.set("authorization", "Bearer migration-secret-key-32-chars");
      const req = new NextRequest("http://localhost:3000/api/migrate", { method: "POST", headers });

      const wrapped = withSecret("MIGRATION_SECRET", handler);
      const result = await wrapped(req);

      expect(handler).toHaveBeenCalled();
      expect(result.status).toBe(200);
    });
  });
});
