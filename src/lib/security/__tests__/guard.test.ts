import { NextRequest, NextResponse } from "next/server";
import { withSecret } from "@/lib/security/guard";

jest.mock("next/navigation");
jest.mock("@/lib/auth");
jest.mock("@/lib/security/permission-access");
jest.mock("@/lib/tenant");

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
      const params = { jobId: "123" };

      const wrapped = withSecret("CRON_SECRET", handler);
      await wrapped(req, { params });

      expect(handler).toHaveBeenCalledWith(req, { params });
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
