import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  CONTRACT_ADDRESS,
  STUDIONET,
  ensureStudionet,
  getListingBundle,
  reassessListing,
  registerAndAssess,
  type WritePhase,
} from "./organicScopeClient";
import type { ListingBundle, Outcome } from "./types";
import { WalletDialog } from "./WalletDialog";
import { subscribeWalletLifecycle, type WalletProviderChoice } from "./walletProviders";

const DEMO_URL = "https://wildlyorganic.com/products/popcorn-oil-butter-alternative";
const DEMO_NOP = "9092131601";

const OUTCOME_COPY: Record<Outcome, { label: string; detail: string; tone: string }> = {
  SUPPORTED_BY_RECORD: { label: "Supported by record", detail: "Current public evidence supports the frozen listing claim.", tone: "success" },
  OPERATION_IDENTITY_MISMATCH: { label: "Operation mismatch", detail: "The named listing party does not match the cited certified operation.", tone: "error" },
  STATUS_INVALID: { label: "Status invalid", detail: "The operation or relevant scope is not currently certified.", tone: "error" },
  SCOPE_OR_PRODUCT_MISMATCH: { label: "Scope mismatch", detail: "The certified scope does not support the advertised product category.", tone: "error" },
  PRODUCT_MAPPING_AMBIGUOUS: { label: "Mapping ambiguous", detail: "The public wording is not strong enough for a supported signal.", tone: "warning" },
  UNRESOLVED: { label: "Unresolved", detail: "Evidence is incomplete, inaccessible, stale-looking, or conflicting.", tone: "warning" },
};

function shortHash(value: string) {
  return value ? `${value.slice(0, 10)}…${value.slice(-8)}` : "Not available";
}

function external(url: string) {
  return { href: url, target: "_blank", rel: "noreferrer" } as const;
}

export default function App() {
  const [walletOpen, setWalletOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [wallet, setWallet] = useState<{ choice: WalletProviderChoice; account: `0x${string}` } | null>(null);
  const [walletChain, setWalletChain] = useState<string | null>(null);
  const [listingUrl, setListingUrl] = useState(DEMO_URL);
  const [nopId, setNopId] = useState(DEMO_NOP);
  const [lookupId, setLookupId] = useState("");
  const [bundle, setBundle] = useState<ListingBundle | null>(null);
  const [busy, setBusy] = useState<"register" | "lookup" | "reassess" | "">("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [activeHash, setActiveHash] = useState<`0x${string}` | null>(null);
  const lookupRef = useRef<HTMLInputElement>(null);

  const deploymentReady = Boolean(CONTRACT_ADDRESS);
  const walletReady = Boolean(wallet && walletChain === STUDIONET.hexId);
  const outcome = bundle ? OUTCOME_COPY[bundle.current.outcome] : null;
  const explorerContract = CONTRACT_ADDRESS
    ? `${STUDIONET.explorerUrl}/address/${CONTRACT_ADDRESS}`
    : STUDIONET.explorerUrl;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key === "/" && !target?.matches("input, textarea")) {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === "Escape") setPaletteOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const provider = wallet?.choice.provider;
    if (!provider) {
      setWalletChain(null);
      return;
    }
    let active = true;
    const refresh = async () => {
      try {
        const chain = await provider.request({ method: "eth_chainId" });
        if (active) setWalletChain(typeof chain === "string" ? chain.toLowerCase() : null);
      } catch {
        if (active) setWalletChain(null);
      }
    };
    const onAccountsChanged = (accounts: unknown) => {
      const next = Array.isArray(accounts) && typeof accounts[0] === "string" ? accounts[0] as `0x${string}` : null;
      setWallet((current) => next && current ? { ...current, account: next } : null);
      void refresh();
    };
    const cleanup = subscribeWalletLifecycle(provider, {
      onAccountsChanged,
      onChainChanged: () => { void refresh(); },
      onDisconnect: () => { setWallet(null); setWalletChain(null); },
    });
    void refresh();
    return () => {
      active = false;
      cleanup();
    };
  }, [wallet]);

  const phaseNotice = (phase: WritePhase) => {
    const copy: Record<WritePhase, string> = {
      reconciling: "Reconciling any previous transaction before retrying…",
      signing: "Waiting for wallet signature…",
      pending: "Transaction submitted and saved locally; you may leave and resume later.",
      consensus: "Independent validators are checking live evidence in the background…",
      finalized: "Transaction finalized; checking execution result…",
      readback: "Reading the authoritative contract state back…",
    };
    setNotice(copy[phase]);
  };

  const history = useMemo(() => bundle ? [...bundle.history].reverse() : [], [bundle]);

  const load = async (id: number) => {
    setError("");
    setNotice("");
    const loaded = await getListingBundle(id);
    setBundle(loaded);
    setLookupId(String(id));
    return loaded;
  };

  const lookup = async (event?: FormEvent) => {
    event?.preventDefault();
    const id = Number(lookupId);
    setBusy("lookup");
    try {
      await load(id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this listing.");
    } finally {
      setBusy("");
    }
  };

  const requireWallet = () => {
    if (!deploymentReady) {
      setError("Contract writes remain locked until a real Studionet deployment is configured.");
      return null;
    }
    if (!wallet) {
      setWalletOpen(true);
      return null;
    }
    if (!walletReady) {
      setError(`Switch the selected wallet to Studionet (${STUDIONET.hexId}) before signing.`);
      return null;
    }
    return wallet;
  };

  const register = async (event: FormEvent) => {
    event.preventDefault();
    const selected = requireWallet();
    if (!selected) return;
    setError("");
    setActiveHash(null);
    setNotice("Preparing transaction lifecycle…");
    setBusy("register");
    try {
      const result = await registerAndAssess(selected.choice.provider, selected.account, listingUrl.trim(), nopId.trim(), phaseNotice, setActiveHash);
      await load(result.listingId);
      setNotice(`Finalized and verified. Listing #${result.listingId} was read back from Studionet.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Assessment transaction failed.");
      setNotice("");
    } finally {
      setBusy("");
    }
  };

  const reassess = async () => {
    if (!bundle) return;
    const selected = requireWallet();
    if (!selected) return;
    setError("");
    setActiveHash(null);
    setNotice("Starting a deep live-evidence recheck. This runs only when you explicitly request it.");
    setBusy("reassess");
    try {
      const result = await reassessListing(selected.choice.provider, selected.account, bundle.id, phaseNotice, setActiveHash);
      const loaded = await load(bundle.id);
      setNotice(result.changed
        ? `Revision ${loaded.current.revision_index} finalized and verified by readback.`
        : "Finalized with no material evidence change; no duplicate revision was appended.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Reassessment failed.");
      setNotice("");
    } finally {
      setBusy("");
    }
  };

  const openLookup = () => {
    setPaletteOpen(false);
    window.setTimeout(() => lookupRef.current?.focus(), 0);
  };

  const switchNetwork = async () => {
    if (!wallet) return;
    setError("");
    try {
      await ensureStudionet(wallet.choice.provider);
      setWalletChain(STUDIONET.hexId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not switch the selected wallet to Studionet.");
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="OrganicScope home"><span className="brand-mark">OS</span><span>OrganicScope</span></a>
        <nav aria-label="Primary navigation">
          <a href="#assess">Assess</a><a href="#evidence">Evidence</a><a href="#history">History</a>
        </nav>
        <div className="top-actions">
          <button className="command-button" type="button" onClick={() => setPaletteOpen(true)}><span>Find record</span><kbd>/</kbd></button>
          <button className="button button-quiet" type="button" onClick={() => setWalletOpen(true)}>
            {wallet ? `Switch wallet · ${wallet.account.slice(0, 6)}…${wallet.account.slice(-4)}` : "Connect wallet"}
          </button>
          {wallet && <button className="text-button" type="button" onClick={() => { setWallet(null); setWalletChain(null); }}>Disconnect</button>}
          {wallet && !walletReady && <button className="text-button" type="button" onClick={switchNetwork}>Switch to Studionet</button>}
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Public claim ↔ official certification scope</p>
            <h1>Check the evidence relationship. Not the physical product.</h1>
            <p className="hero-lede">OrganicScope asks GenLayer validators whether an exact public listing claim is supported by the current USDA Organic INTEGRITY record tied to a canonical NOP ID.</p>
            <a className="hero-cta" href="#assess">Assess a listing <span aria-hidden="true">→</span></a>
          </div>
          <aside className="boundary-card" aria-label="Product boundary">
            <span className="status-dot" />
            <div><strong>Evidence assessment only</strong><p>No organic certificate is issued. No supply-chain or physical-goods provenance is asserted.</p></div>
          </aside>
        </section>

        {!deploymentReady && (
          <section className="deployment-lock" role="status">
            <div><p className="eyebrow">Pre-deployment state</p><h2>Studionet contract not configured</h2></div>
            <p>The interface is complete, but reads and writes stay honestly locked until a real deployed address is supplied after account and wallet confirmation.</p>
          </section>
        )}

        <section className="workbench" id="assess">
          <form className="assessment-form panel" onSubmit={register}>
            <div className="panel-heading"><p className="eyebrow">New assessment</p><h2>Freeze a listing claim</h2></div>
            <label>Public product URL<input type="url" value={listingUrl} onChange={(event) => setListingUrl(event.target.value)} placeholder="https://seller.example/product" required /></label>
            <label>USDA NOP operation ID<input inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={nopId} onChange={(event) => setNopId(event.target.value.replace(/\D/g, ""))} placeholder="10 digits" required /></label>
            <p className="field-note">The official USDA profile URL is derived in the contract. Mirrors cannot be submitted as evidence. After signing, the saved transaction continues through consensus even if you leave this page.</p>
            <button className="button button-primary" type="submit" disabled={busy !== "" || !deploymentReady || !walletReady}>{busy === "register" ? "Tracking transaction…" : "Register & assess"}</button>
            <button className="text-button" type="button" onClick={() => { setListingUrl(DEMO_URL); setNopId(DEMO_NOP); }}>Restore verified demo inputs</button>
          </form>

          <section className="lookup-panel panel">
            <div className="panel-heading"><p className="eyebrow">Public read</p><h2>Inspect a record</h2></div>
            <form className="lookup-form" onSubmit={lookup}>
              <label htmlFor="listing-id">Listing ID</label>
              <div><input ref={lookupRef} id="listing-id" inputMode="numeric" value={lookupId} onChange={(event) => setLookupId(event.target.value.replace(/\D/g, ""))} placeholder="e.g. 1" /><button className="button button-dark" type="submit" disabled={busy !== "" || !deploymentReady}>{busy === "lookup" ? "Loading…" : "Load"}</button></div>
            </form>
            <dl className="network-facts"><div><dt>Network</dt><dd>Studionet · {STUDIONET.id}</dd></div><div><dt>Evidence source</dt><dd>USDA Organic INTEGRITY</dd></div><div><dt>Marketplace signal</dt><dd>Fail-closed</dd></div></dl>
          </section>
        </section>

        {(notice || error) && <div className={`notice ${error ? "notice-error" : "notice-info"}`} role={error ? "alert" : "status"}>{error || notice}{activeHash && <a {...external(`${STUDIONET.explorerUrl}/transactions/${activeHash}`)}>Track transaction ↗</a>}</div>}

        {bundle && outcome ? (
          <section className="result-area" id="evidence">
            <div className={`verdict verdict-${outcome.tone}`}>
              <div><p className="eyebrow">Current on-chain outcome · Revision {bundle.current.revision_index}</p><h2>{outcome.label}</h2><p>{outcome.detail}</p></div>
              <div className="eligibility"><span>Marketplace eligibility</span><strong>{bundle.eligible ? "TRUE" : "FALSE"}</strong></div>
            </div>

            <div className="evidence-grid">
              <article className="evidence-card listing-evidence">
                <div className="evidence-label"><span>Listing evidence</span><a {...external(bundle.listing.listing_url)}>Open source ↗</a></div>
                <h3>{bundle.current.listing_title || "Title unavailable"}</h3>
                <dl><div><dt>Brand</dt><dd>{bundle.current.listing_brand || "Not found"}</dd></div><div><dt>SKU</dt><dd>{bundle.current.listing_sku || "Not found"}</dd></div><div><dt>Claim</dt><dd>{bundle.current.organic_claim || "Not found"}</dd></div><div><dt>Product basis</dt><dd>{bundle.current.product_basis || "Not found"}</dd></div></dl>
                <p className="fingerprint"><span>Fact hash</span><code title={bundle.current.listing_fingerprint}>{shortHash(bundle.current.listing_fingerprint)}</code></p>
              </article>
              <div className="evidence-rail" aria-hidden="true"><span>{bundle.current.product_mapping}</span></div>
              <article className="evidence-card usda-evidence">
                <div className="evidence-label"><span>Official USDA record</span><a {...external(`https://organic.ams.usda.gov/Integrity/CP/OPP?nopid=${bundle.current.nop_id}`)}>Open source ↗</a></div>
                <h3>{bundle.current.operation_name || "Operation unavailable"}</h3>
                <dl><div><dt>NOP ID</dt><dd>{bundle.current.nop_id}</dd></div><div><dt>Operation status</dt><dd>{bundle.current.operation_status || "Not found"}</dd></div><div><dt>Relevant scope</dt><dd>{bundle.current.scope_name} · {bundle.current.scope_status}</dd></div><div><dt>Certified products</dt><dd>{bundle.current.certified_product_summary || "Not found"}</dd></div><div><dt>Official revision</dt><dd>{bundle.current.official_revision || "Not found"}</dd></div></dl>
                <p className="fingerprint"><span>Fact hash</span><code title={bundle.current.usda_evidence_fingerprint}>{shortHash(bundle.current.usda_evidence_fingerprint)}</code></p>
              </article>
            </div>

            <section className="reasoning-panel panel">
              <div><p className="eyebrow">Consensus rationale</p><h2>Why this signal was written</h2></div>
              <div className="reasoning-copy"><p>{bundle.current.explanation || "No explanation was available."}</p><dl><div><dt>Identity relation</dt><dd>{bundle.current.identity_match || "UNRESOLVED"}</dd></div><div><dt>Product mapping</dt><dd>{bundle.current.product_mapping || "UNRESOLVED"}</dd></div><div><dt>History relation</dt><dd>{bundle.current.history_relation}</dd></div><div><dt>Evidence complete</dt><dd>{bundle.current.evidence_complete ? "YES" : "NO"}</dd></div></dl></div>
            </section>

            <section className="history-section" id="history">
              <div className="section-heading"><div><p className="eyebrow">Append-only trail</p><h2>Assessment history</h2></div><button className="button button-dark" type="button" onClick={reassess} disabled={busy !== "" || !deploymentReady || !walletReady}>{busy === "reassess" ? "Deep recheck running…" : "Run deep evidence recheck"}</button></div>
              <ol className="history-list">{history.map((item) => <li key={item.revision_index}><span className={`history-status verdict-${OUTCOME_COPY[item.outcome].tone}`} /><div><strong>Revision {item.revision_index} · {OUTCOME_COPY[item.outcome].label}</strong><p>USDA revision {item.official_revision || "unavailable"} · {item.scope_name || "scope unresolved"}</p></div><code>{shortHash(item.usda_evidence_fingerprint)}</code></li>)}</ol>
            </section>
          </section>
        ) : (
          <section className="empty-workspace" id="evidence">
            <p className="eyebrow">Evidence workspace</p><h2>No on-chain record loaded</h2><p>Load a listing ID to compare the frozen product claim with its independently rendered USDA operation record.</p>
          </section>
        )}
      </main>

      <footer><div><strong>OrganicScope</strong><p>Evidence relationship assessment on GenLayer Studionet.</p></div><div className="footer-links"><a {...external("https://www.ams.usda.gov/services/organic-certification")}>USDA organic certification</a><a {...external("https://docs.genlayer.com/developers")}>GenLayer developers</a><a {...external(explorerContract)}>Studionet Explorer</a></div><p className="footer-disclosure">Not affiliated with USDA. Not an organic certificate or a physical-product provenance claim.</p></footer>

      <WalletDialog open={walletOpen} onClose={() => setWalletOpen(false)} onConnected={(choice, account) => setWallet({ choice, account })} />
      {paletteOpen && <div className="palette-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}><section className="command-palette" role="dialog" aria-modal="true" aria-label="Find OrganicScope record"><div className="palette-input"><span aria-hidden="true">⌕</span><input autoFocus inputMode="numeric" placeholder="Enter listing ID" value={lookupId} onChange={(event) => setLookupId(event.target.value.replace(/\D/g, ""))} onKeyDown={(event) => { if (event.key === "Enter") { setPaletteOpen(false); void lookup(); } }} /></div><button type="button" onClick={openLookup}><span>Focus public record lookup</span><kbd>Enter</kbd></button><a href="#assess" onClick={() => setPaletteOpen(false)}><span>Start a new assessment</span><span>→</span></a></section></div>}
    </div>
  );
}
