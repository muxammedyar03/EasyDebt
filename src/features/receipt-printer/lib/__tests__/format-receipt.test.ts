import { generateSingleReceiptHtml, generateTimelineReceiptHtml, resolveReceiptStoreName } from "../format-receipt";
import type { SingleReceiptData } from "../../model/types";

jest.mock("@/config/app-config", () => ({ APP_CONFIG: { name: "EasyDebt" } }));

const payment: SingleReceiptData = {
  type: "PAYMENT",
  docNumber: 1,
  date: new Date("2026-05-12T12:00:00"),
  debtorName: "Ali",
  debtorPhone: null,
  employeeName: null,
  amount: 50000,
  paymentType: "CASH",
  previousBalance: 100000,
  newBalance: 50000,
};

describe("receipt store name", () => {
  it("prints the configured store name instead of a hardcoded one", () => {
    const html = generateSingleReceiptHtml({ ...payment, storeName: "Samar Market" });
    expect(html).toContain('<h1 class="receipt-app-name">Samar Market</h1>');
    expect(html).not.toContain("FEAT MARKET");
  });

  it("falls back to the default name when none is set", () => {
    expect(resolveReceiptStoreName(undefined)).toBe("EasyDebt");
    expect(resolveReceiptStoreName("   ")).toBe("EasyDebt");
    expect(generateSingleReceiptHtml(payment)).toContain('<h1 class="receipt-app-name">EasyDebt</h1>');
  });

  it("escapes the store name in printed HTML", () => {
    const html = generateTimelineReceiptHtml({
      storeName: `<img src=x onerror="alert(1)">`,
      debtorName: "Ali",
      debtorPhone: null,
      debtorAddress: null,
      employeeName: null,
      timeline: [],
      totalDebt: 0,
      totalPaid: 0,
      remaining: 0,
      generatedAt: new Date(),
    });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});
