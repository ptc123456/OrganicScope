export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
  isMetaMask?: boolean;
  isCoinbaseWallet?: boolean;
  providers?: Eip1193Provider[];
}

export interface WalletProviderChoice {
  id: string;
  name: string;
  icon?: string;
  rdns?: string;
  provider: Eip1193Provider;
}

export interface WalletLifecycleHandlers {
  onAccountsChanged(accounts: unknown): void;
  onChainChanged(chainId: unknown): void;
  onDisconnect(error: unknown): void;
}

interface AnnounceProviderEvent extends Event {
  detail: {
    info: { uuid: string; name: string; icon?: string; rdns?: string };
    provider: Eip1193Provider;
  };
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export function dedupeProviders(
  providers: WalletProviderChoice[],
): WalletProviderChoice[] {
  const seenObjects = new Set<Eip1193Provider>();
  const seenIds = new Set<string>();
  return providers.filter((choice) => {
    if (seenObjects.has(choice.provider) || seenIds.has(choice.id)) return false;
    seenObjects.add(choice.provider);
    seenIds.add(choice.id);
    return true;
  });
}

function legacyName(provider: Eip1193Provider, index: number): string {
  if (provider.isCoinbaseWallet) return "Coinbase Wallet";
  if (provider.isMetaMask) return "MetaMask";
  return index === 0 ? "Browser wallet" : `Browser wallet ${index + 1}`;
}

export function discoverWalletProviders(
  onChange: (choices: WalletProviderChoice[]) => void,
): () => void {
  const found: WalletProviderChoice[] = [];
  const publish = () => onChange(dedupeProviders(found));

  const onAnnounce = (event: Event) => {
    const announced = event as AnnounceProviderEvent;
    found.push({
      id: announced.detail.info.uuid,
      name: announced.detail.info.name,
      icon: announced.detail.info.icon,
      rdns: announced.detail.info.rdns,
      provider: announced.detail.provider,
    });
    publish();
  };

  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));

  const injected = window.ethereum?.providers ??
    (window.ethereum ? [window.ethereum] : []);
  injected.forEach((provider, index) => {
    found.push({
      id: `legacy-${index}-${legacyName(provider, index)}`,
      name: legacyName(provider, index),
      provider,
    });
  });
  publish();

  return () => window.removeEventListener("eip6963:announceProvider", onAnnounce);
}

export async function requestWalletAccount(
  choice: WalletProviderChoice,
): Promise<`0x${string}`> {
  const accounts = await choice.provider.request({ method: "eth_requestAccounts" });
  if (!Array.isArray(accounts) || typeof accounts[0] !== "string") {
    throw new Error("The selected wallet returned no account.");
  }
  return accounts[0] as `0x${string}`;
}

export function subscribeWalletLifecycle(
  provider: Eip1193Provider,
  handlers: WalletLifecycleHandlers,
): () => void {
  const accountsChanged = (...args: unknown[]) => handlers.onAccountsChanged(args[0]);
  const chainChanged = (...args: unknown[]) => handlers.onChainChanged(args[0]);
  const disconnected = (...args: unknown[]) => handlers.onDisconnect(args[0]);
  provider.on?.("accountsChanged", accountsChanged);
  provider.on?.("chainChanged", chainChanged);
  provider.on?.("disconnect", disconnected);
  return () => {
    provider.removeListener?.("accountsChanged", accountsChanged);
    provider.removeListener?.("chainChanged", chainChanged);
    provider.removeListener?.("disconnect", disconnected);
  };
}
