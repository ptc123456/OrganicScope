import { describe, expect, it, vi } from "vitest";
import { dedupeProviders, requestWalletAccount, type Eip1193Provider } from "./walletProviders";

describe("wallet provider selection", () => {
  it("deduplicates the same provider object", () => {
    const provider: Eip1193Provider = { request: vi.fn() };
    expect(dedupeProviders([
      { id: "one", name: "First", provider },
      { id: "two", name: "Duplicate", provider },
    ])).toHaveLength(1);
  });

  it("requests accounts only after a concrete provider is selected", async () => {
    const request = vi.fn().mockResolvedValue(["0x1234567890123456789012345678901234567890"]);
    const choice = { id: "chosen", name: "Chosen wallet", provider: { request } };

    expect(request).not.toHaveBeenCalled();
    await expect(requestWalletAccount(choice)).resolves.toBe("0x1234567890123456789012345678901234567890");
    expect(request).toHaveBeenCalledWith({ method: "eth_requestAccounts" });
  });
});
