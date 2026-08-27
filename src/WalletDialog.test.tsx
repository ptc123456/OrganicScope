import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WalletDialog } from "./WalletDialog";

vi.mock("./walletProviders", () => ({
  discoverWalletProviders: (onUpdate: (choices: unknown[]) => void) => {
    onUpdate([{ id: "metamask", name: "MetaMask", provider: { request: vi.fn() } }]);
    return () => undefined;
  },
  requestWalletAccount: vi.fn(),
}));

describe("WalletDialog", () => {
  it("shows the MetaMask logo when a legacy provider has no announced icon", () => {
    render(<WalletDialog open onClose={vi.fn()} onConnected={vi.fn()} />);
    const button = screen.getByRole("button", { name: /MetaMask/i });
    expect(button.querySelector("img")?.getAttribute("src")).toBe("/metamask-icon.png");
    expect(button.textContent).not.toContain("WMetaMask");
  });
});
