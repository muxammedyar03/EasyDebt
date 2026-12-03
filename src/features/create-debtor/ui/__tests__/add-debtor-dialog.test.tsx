/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AddDebtorDialog } from "../add-debtor-dialog";
import { createDebtor, createDebtorsBatch } from "../../api";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));
jest.mock("next-intl", () => ({
  useTranslations: () => (key: string, params?: Record<string, string | number>) => {
    if (params && "number" in params) return `${key}:${params.number}`;
    if (params && "count" in params) return `${key}:${params.count}`;
    return key;
  },
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() },
}));
jest.mock("../../api", () => ({
  createDebtor: jest.fn(),
  createDebtorsBatch: jest.fn(),
}));

describe("AddDebtorDialog modes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (createDebtor as jest.Mock).mockResolvedValue({ id: 1, external_id: "ext-1" });
    (createDebtorsBatch as jest.Mock).mockResolvedValue({ debtors: [], count: 2 });
  });

  it("renders single debt fields in standard mode", () => {
    render(<AddDebtorDialog open onOpenChange={jest.fn()} debtorEntryMode="standard" />);
    expect(screen.queryByRole("button", { name: "debtor.addDebtItem" })).toBeNull();
    expect(screen.getByText("debtor.addMultipleDescription")).toBeTruthy();
  });

  it("renders itemized debt rows with + button and submits multiple debts in itemized mode", async () => {
    const onOpenChange = jest.fn();
    render(<AddDebtorDialog open onOpenChange={onOpenChange} debtorEntryMode="itemized" />);

    expect(screen.getByText("debtor.addItemizedDescription")).toBeTruthy();
    expect(screen.getByLabelText("debtor.debtItemNoteLabel:1")).toBeTruthy();
    expect(screen.queryByLabelText("debtor.debtItemNoteLabel:2")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "debtor.addDebtItem" }));
    expect(screen.getByLabelText("debtor.debtItemNoteLabel:2")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("debtor.firstName"), { target: { value: "Ali" } });
    fireEvent.change(screen.getByPlaceholderText("debtor.lastName"), { target: { value: "Valiyev" } });
    fireEvent.change(screen.getByLabelText("debtor.debtItemNoteLabel:1"), { target: { value: "armatura" } });
    fireEvent.change(screen.getAllByPlaceholderText("0")[0], { target: { value: "100000" } });
    fireEvent.change(screen.getByLabelText("debtor.debtItemNoteLabel:2"), { target: { value: "kraska temir uchun" } });
    fireEvent.change(screen.getAllByPlaceholderText("0")[1], { target: { value: "50000" } });

    fireEvent.click(screen.getByRole("button", { name: "common.add" }));

    await waitFor(() => {
      expect(createDebtor).toHaveBeenCalledWith({
        first_name: "Ali",
        last_name: "Valiyev",
        phone_number: null,
        address: null,
        debts: [
          { amount: 100000, description: "armatura" },
          { amount: 50000, description: "kraska temir uchun" },
        ],
      });
    });
  });
});
