import { describe, expect, it, vi } from "vitest";
import { dedupeProviders, requestWalletAccount, subscribeWalletLifecycle, type Eip1193Provider } from "./walletProviders";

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

  it("subscribes and cleans up account, chain, and disconnect lifecycle events", () => {
    const listeners = new Map<string, (...args: unknown[]) => void>();
    const provider: Eip1193Provider = {
      request: vi.fn(),
      on: vi.fn((event, listener) => { listeners.set(event, listener); }),
      removeListener: vi.fn((event) => { listeners.delete(event); }),
    };
    const handlers = {
      onAccountsChanged: vi.fn(),
      onChainChanged: vi.fn(),
      onDisconnect: vi.fn(),
    };
    const cleanup = subscribeWalletLifecycle(provider, handlers);

    listeners.get("accountsChanged")?.(["0xabc"]);
    listeners.get("chainChanged")?.("0xf22f");
    listeners.get("disconnect")?.({ code: 4900 });
    expect(handlers.onAccountsChanged).toHaveBeenCalledWith(["0xabc"]);
    expect(handlers.onChainChanged).toHaveBeenCalledWith("0xf22f");
    expect(handlers.onDisconnect).toHaveBeenCalledWith({ code: 4900 });

    cleanup();
    expect(provider.removeListener).toHaveBeenCalledTimes(3);
  });
});
