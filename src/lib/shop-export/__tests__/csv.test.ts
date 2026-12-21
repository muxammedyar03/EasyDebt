import { csvCell, csvLine, isExportTable } from "../csv";

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('Ali, "Bek"\nx')).toBe('"Ali, ""Bek""\nx"');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('\'=HYPERLINK(""x"")"'.replace(/^'/, "'"));
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell("@sum")).toBe("'@sum");
  });

  it("writes null as empty and dates as ISO strings", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(new Date("2026-12-21T00:00:00Z"))).toBe("2026-12-21T00:00:00.000Z");
  });
});

describe("csvLine", () => {
  it("ends rows with CRLF", () => {
    expect(csvLine(["a", 1, null])).toBe("a,1,\r\n");
  });
});

describe("isExportTable", () => {
  it("accepts only the allowlisted tables", () => {
    expect(isExportTable("debtors")).toBe(true);
    expect(isExportTable("settings")).toBe(false);
    expect(isExportTable("users")).toBe(false);
  });
});
