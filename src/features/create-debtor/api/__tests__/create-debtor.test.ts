/**
 * createDebtor API tests: mock fetch for success, 4xx, 5xx.
 */
import { createDebtor, createDebtorsBatch } from "../create-debtor";

const successPayload = {
  first_name: "John",
  last_name: "Doe",
  phone_number: "+998901234567",
  address: null,
  debt_amount: null,
  debt_description: null,
};

const successResponse = {
  id: 1,
  external_id: "ext-1",
  first_name: "John",
  last_name: "Doe",
};

describe("createDebtor", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns result on success (2xx)", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(successResponse),
    });
    const result = await createDebtor(successPayload);
    expect(result).toEqual(successResponse);
    expect(result.id).toBe(1);
    expect(result.external_id).toBe("ext-1");
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/debtors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(successPayload),
    });
  });

  it("throws with API error message on 4xx", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ error: "Validation failed" }),
    });
    await expect(createDebtor(successPayload)).rejects.toThrow("Validation failed");
  });

  it("throws with API error message on 5xx", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ error: "Server error" }),
    });
    await expect(createDebtor(successPayload)).rejects.toThrow("Server error");
  });

  it("throws generic message when response has no error body", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.reject(new Error("parse error")),
    });
    await expect(createDebtor(successPayload)).rejects.toThrow("Qarzdor qo'shishda xatolik yuz berdi");
  });
});

describe("createDebtorsBatch", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("sends batch payload and returns created debtors", async () => {
    const payloads = [
      successPayload,
      { ...successPayload, first_name: "Jane", last_name: "Smith", debt_amount: 50000 },
    ];
    const batchResponse = {
      debtors: [successResponse, { id: 2, external_id: "ext-2", first_name: "Jane", last_name: "Smith" }],
      count: 2,
    };

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(batchResponse),
    });

    const result = await createDebtorsBatch(payloads);
    expect(result).toEqual(batchResponse);
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/debtors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ debtors: payloads }),
    });
  });

  it("rejects empty payloads array before fetching", async () => {
    globalThis.fetch = jest.fn();
    await expect(createDebtorsBatch([])).rejects.toThrow("Kamida bitta qarzdor kiritish shart");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("throws API error message on 4xx", async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ error: "Ma'lumotlar noto'g'ri kiritilgan" }),
    });
    await expect(createDebtorsBatch([successPayload])).rejects.toThrow("Ma'lumotlar noto'g'ri kiritilgan");
  });

  it("sends itemized debts array in batch payload", async () => {
    const itemizedPayload = {
      first_name: "Ali",
      last_name: "Valiyev",
      debts: [
        { description: "armatura", amount: 100000 },
        { description: "kraska", amount: 50000 },
      ],
    };
    const batchResponse = {
      debtors: [{ id: 10, external_id: "ext-10", first_name: "Ali", last_name: "Valiyev" }],
      count: 1,
    };
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(batchResponse),
    });

    const result = await createDebtorsBatch([itemizedPayload]);
    expect(result).toEqual(batchResponse);
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/debtors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ debtors: [itemizedPayload] }),
    });
  });
});
