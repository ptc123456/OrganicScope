import { useEffect, useRef, useState } from "react";
import {
  discoverWalletProviders,
  requestWalletAccount,
  type WalletProviderChoice,
} from "./walletProviders";

interface WalletDialogProps {
  open: boolean;
  onClose(): void;
  onConnected(choice: WalletProviderChoice, account: `0x${string}`): void;
}

export function WalletDialog({ open, onClose, onConnected }: WalletDialogProps) {
  const [providers, setProviders] = useState<WalletProviderChoice[]>([]);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setPendingId("");
    const cleanup = discoverWalletProviders(setProviders);
    closeRef.current?.focus();
    return cleanup;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const connect = async (choice: WalletProviderChoice) => {
    setError("");
    setPendingId(choice.id);
    try {
      const account = await requestWalletAccount(choice);
      onConnected(choice, account);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Wallet connection failed.");
    } finally {
      setPendingId("");
    }
  };

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="wallet-dialog" role="dialog" aria-modal="true" aria-labelledby="wallet-title">
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">Explicit provider selection</p>
            <h2 id="wallet-title">Choose a wallet</h2>
          </div>
          <button ref={closeRef} className="icon-button" type="button" onClick={onClose} aria-label="Close wallet selector">×</button>
        </div>
        <p className="muted">OrganicScope will request accounts only from the provider you choose.</p>
        <div className="wallet-list">
          {providers.map((choice) => (
            <button key={choice.id} type="button" className="wallet-choice" disabled={Boolean(pendingId)} onClick={() => connect(choice)}>
              {choice.icon?.startsWith("data:image/") || choice.name === "MetaMask"
                ? <img src={choice.icon?.startsWith("data:image/") ? choice.icon : "/metamask-icon.png"} alt="" />
                : <span className="wallet-mark" aria-hidden="true">W</span>}
              <span><strong>{choice.name}</strong><small>{choice.rdns ?? "Injected browser provider"}</small></span>
              <span aria-hidden="true">→</span>
            </button>
          ))}
          {providers.length === 0 && (
            <div className="empty-state"><strong>No wallet providers found.</strong><span>Install or enable a compatible browser wallet, then reopen this selector.</span></div>
          )}
        </div>
        {error && <p className="inline-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
