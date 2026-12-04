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
    window.sessionStorage.clear();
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

    await waitFor(() => {
      expect(window.sessionStorage.getItem("easydebt:add-debtor-draft:default:itemized")).toBeNull();
    });
  });

  it("saves standard draft to sessionStorage when accidentally closed and restores on reopen", async () => {
    const onOpenChange = jest.fn();
    const { unmount } = render(
      <AddDebtorDialog open onOpenChange={onOpenChange} debtorEntryMode="standard" clientId={10} />,
    );

    fireEvent.change(screen.getByPlaceholderText("debtor.firstName"), { target: { value: "Sardor" } });
    fireEvent.change(screen.getByPlaceholderText("debtor.lastName"), { target: { value: "Karimov" } });
    fireEvent.change(screen.getByPlaceholderText("0"), { target: { value: "125000" } });

    fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    await waitFor(() => {
      expect(window.sessionStorage.getItem("easydebt:add-debtor-draft:10:standard")).toContain("Sardor");
    });

    unmount();

    render(<AddDebtorDialog open onOpenChange={jest.fn()} debtorEntryMode="standard" clientId={10} />);

    await waitFor(() => {
      expect((screen.getByPlaceholderText("debtor.firstName") as HTMLInputElement).value).toBe("Sardor");
      expect((screen.getByPlaceholderText("debtor.lastName") as HTMLInputElement).value).toBe("Karimov");
      expect((screen.getByPlaceholderText("0") as HTMLInputElement).value).toBe("125 000");
    });
  });

  it("saves itemized draft with multiple debt rows to sessionStorage and isolates per clientId", async () => {
    const { unmount } = render(
      <AddDebtorDialog open onOpenChange={jest.fn()} debtorEntryMode="itemized" clientId={1} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "debtor.addDebtItem" }));
    fireEvent.change(screen.getByPlaceholderText("debtor.firstName"), { target: { value: "Dilshod" } });
    fireEvent.change(screen.getByLabelText("debtor.debtItemNoteLabel:1"), { target: { value: "sement" } });
    fireEvent.change(screen.getAllByPlaceholderText("0")[0], { target: { value: "75000" } });
    fireEvent.change(screen.getByLabelText("debtor.debtItemNoteLabel:2"), { target: { value: "g'isht" } });
    fireEvent.change(screen.getAllByPlaceholderText("0")[1], { target: { value: "25000" } });

    await waitFor(() => {
      expect(window.sessionStorage.getItem("easydebt:add-debtor-draft:1:itemized")).toContain("sement");
    });

    unmount();

    // Different tenant must not see client 1's draft
    const otherTenant = render(
      <AddDebtorDialog open onOpenChange={jest.fn()} debtorEntryMode="itemized" clientId={2} />,
    );
    expect((screen.getByPlaceholderText("debtor.firstName") as HTMLInputElement).value).toBe("");
    otherTenant.unmount();

    // Original tenant restores both debt rows
    render(<AddDebtorDialog open onOpenChange={jest.fn()} debtorEntryMode="itemized" clientId={1} />);
    await waitFor(() => {
      expect((screen.getByPlaceholderText("debtor.firstName") as HTMLInputElement).value).toBe("Dilshod");
      expect((screen.getByLabelText("debtor.debtItemNoteLabel:1") as HTMLInputElement).value).toBe("sement");
      expect((screen.getByLabelText("debtor.debtItemNoteLabel:2") as HTMLInputElement).value).toBe("g'isht");
    });
  });

  it("clears sessionStorage draft when reset button is clicked", async () => {
    render(<AddDebtorDialog open onOpenChange={jest.fn()} debtorEntryMode="standard" clientId={5} />);

    fireEvent.change(screen.getByPlaceholderText("debtor.firstName"), { target: { value: "Aziz" } });
    await waitFor(() => {
      expect(window.sessionStorage.getItem("easydebt:add-debtor-draft:5:standard")).toContain("Aziz");
    });

    fireEvent.click(screen.getByRole("button", { name: "debtor.resetForm" }));

    await waitFor(() => {
      expect((screen.getByPlaceholderText("debtor.firstName") as HTMLInputElement).value).toBe("");
      expect(window.sessionStorage.getItem("easydebt:add-debtor-draft:5:standard")).toBeNull();
    });
  });
});
