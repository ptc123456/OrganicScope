import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import {
  ExecutionResult,
  TransactionResult as ConsensusResult,
  TransactionStatus,
  type Address,
  type Hash,
} from "genlayer-js/types";
import type {
  Assessment,
  ListingBundle,
  ListingRecord,
  TransactionResult,
} from "./types";
import type { Eip1193Provider } from "./walletProviders";
import {
  completePendingReadback,
  didAppendAssessment,
  guardReceiptBeforeReadback,
  loadPendingTransaction,
  savePendingTransaction,
  type PendingTransaction,
} from "./transactionJournal";

export const STUDIONET = {
  id: studionet.id,
  hexId: `0x${studionet.id.toString(16)}`,
  name: studionet.name,
  rpcUrl: studionet.rpcUrls.default.http[0],
  explorerUrl: "https://explorer-studio.genlayer.com",
} as const;

const configuredAddress = import.meta.env.VITE_CONTRACT_ADDRESS?.trim();
export const CONTRACT_ADDRESS = configuredAddress &&
  /^0x[0-9a-fA-F]{40}$/.test(configuredAddress)
  ? (configuredAddress as Address)
  : null;

const readClient = createClient({ chain: studionet });

export type WritePhase = "reconciling" | "signing" | "pending" | "consensus" | "finalized" | "readback";

async function verifyPendingReadback(pending: PendingTransaction): Promise<{ listingId: number; changed: boolean }> {
  if (pending.functionName === "reassess") {
    const listingId = pending.expected.listingId;
    if (!listingId) throw new Error("The reassessment journal has no listing ID.");
    const after = await getAssessmentCount(listingId);
    const changed = didAppendAssessment(pending.expected.before, after);
    await getListingBundle(listingId);
    return { listingId, changed };
  }

  const { before, listingUrl, nopId } = pending.expected;
  if (!listingUrl || !nopId) throw new Error("The registration journal has incomplete readback intent.");
  const after = await getTotalListings();
  if (after <= before) throw new Error("Finalized registration has no listing readback.");
  const newIds = Array.from(
    { length: Math.min(after - before, 25) },
    (_, index) => before + index + 1,
  );
  const candidates = await Promise.all(newIds.map(async (id) => ({ id, record: await getListing(id) })));
  const exact = candidates.filter(({ record }) => record.listing_url === listingUrl && record.nop_id === nopId);
  if (exact.length !== 1) throw new Error("Finalized registration readback is ambiguous; inspect the recorded hash.");
  await getListingBundle(exact[0].id);
  return { listingId: exact[0].id, changed: true };
}

async function waitForSuccessfulFinality(hash: `0x${string}`, onPhase?: (phase: WritePhase) => void): Promise<void> {
  onPhase?.("consensus");
  const receipt = await readClient.waitForTransactionReceipt({
    hash: hash as Hash,
    status: TransactionStatus.FINALIZED,
    interval: 10_000,
    retries: 180,
  });
  const finalized = receipt.statusName === TransactionStatus.FINALIZED;
  guardReceiptBeforeReadback({
    finalized,
    consensusSucceeded: receipt.resultName === ConsensusResult.MAJORITY_AGREE,
    executionSucceeded: receipt.txExecutionResultName === ExecutionResult.FINISHED_WITH_RETURN,
  });
  onPhase?.("finalized");
}

type ReconciledWrite = { pending: PendingTransaction; result: TransactionResult };

async function reconcilePendingWrite(
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<ReconciledWrite | null> {
  const existing = loadPendingTransaction();
  if (!existing) return null;
  onSubmitted?.(existing.hash);
  onPhase?.("reconciling");
  await waitForSuccessfulFinality(existing.hash, onPhase);
  onPhase?.("readback");
  const completed = await completePendingReadback(verifyPendingReadback);
  if (!completed) throw new Error("The recorded transaction journal disappeared before readback.");
  return { pending: completed.pending, result: { hash: completed.pending.hash, ...completed.result } };
}

function requireAddress(): Address {
  if (!CONTRACT_ADDRESS) {
    throw new Error("OrganicScope has not been deployed to Studionet yet.");
  }
  return CONTRACT_ADDRESS;
}

function parseJson<T>(value: unknown, label: string): T {
  if (typeof value !== "string") {
    throw new Error(`${label} returned an unexpected response.`);
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    throw new Error(`${label} returned invalid JSON.`);
  }
}

function asNumber(value: unknown, label: string): number {
  const number = typeof value === "bigint" ? Number(value) : Number(value);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new Error(`${label} returned an invalid integer.`);
  }
  return number;
}

async function read(functionName: string, args: (string | bigint)[] = []) {
  return readClient.readContract({
    address: requireAddress(),
    functionName,
    args,
  });
}

export async function getTotalListings(): Promise<number> {
  return asNumber(await read("get_total_listings"), "Listing total");
}

export async function getListing(id: number): Promise<ListingRecord> {
  return parseJson<ListingRecord>(
    await read("get_listing", [BigInt(id)]),
    "Listing",
  );
}

export async function getAssessmentCount(id: number): Promise<number> {
  return asNumber(
    await read("get_assessment_count", [BigInt(id)]),
    "Assessment count",
  );
}

export async function getAssessment(
  id: number,
  revision: number,
): Promise<Assessment> {
  return parseJson<Assessment>(
    await read("get_assessment", [BigInt(id), BigInt(revision)]),
    "Assessment",
  );
}

export async function getListingBundle(id: number): Promise<ListingBundle> {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid listing ID.");
  const [listing, count, eligible] = await Promise.all([
    getListing(id),
    getAssessmentCount(id),
    read("get_marketplace_eligibility", [BigInt(id)]),
  ]);
  if (count < 1) throw new Error("This listing has no assessment.");
  const history = await Promise.all(
    Array.from({ length: count }, (_, revision) => getAssessment(id, revision)),
  );
  return { id, listing, current: history[count - 1], history, eligible: eligible === true };
}

export async function ensureStudionet(provider: Eip1193Provider): Promise<void> {
  const current = await provider.request({ method: "eth_chainId" });
  if (typeof current === "string" && current.toLowerCase() === STUDIONET.hexId) return;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: STUDIONET.hexId }],
    });
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code !== 4902) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: STUDIONET.hexId,
        chainName: STUDIONET.name,
        nativeCurrency: studionet.nativeCurrency,
        rpcUrls: [STUDIONET.rpcUrl],
        blockExplorerUrls: [STUDIONET.explorerUrl],
      }],
    });
  }
}

async function finalizedWrite(
  provider: Eip1193Provider,
  account: `0x${string}`,
  functionName: PendingTransaction["functionName"],
  args: (string | bigint)[],
  expected: PendingTransaction["expected"],
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<`0x${string}`> {
  await ensureStudionet(provider);
  onPhase?.("signing");
  const writeClient = createClient({
    chain: studionet,
    account,
    provider,
  });
  const hash = await writeClient.writeContract({
    address: requireAddress(),
    functionName,
    args,
    value: 0n,
  }) as Hash;
  savePendingTransaction({ hash: hash as `0x${string}`, functionName, account, startedAt: new Date().toISOString(), expected });
  onSubmitted?.(hash as `0x${string}`);
  onPhase?.("pending");
  await waitForSuccessfulFinality(hash as `0x${string}`, onPhase);
  return hash as `0x${string}`;
}

export async function registerAndAssess(
  provider: Eip1193Provider,
  account: `0x${string}`,
  listingUrl: string,
  nopId: string,
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<TransactionResult> {
  const reconciled = await reconcilePendingWrite(onPhase, onSubmitted);
  if (reconciled) {
    if (reconciled.pending.functionName === "register_and_assess") return reconciled.result;
    throw new Error(`Recovered ${reconciled.pending.functionName} transaction ${reconciled.pending.hash}; no new write was sent.`);
  }
  const before = await getTotalListings();
  const hash = await finalizedWrite(
    provider,
    account,
    "register_and_assess",
    [listingUrl, nopId],
    { before, listingUrl, nopId },
    onPhase,
    onSubmitted,
  );
  onPhase?.("readback");
  const completed = await completePendingReadback(verifyPendingReadback);
  if (!completed) throw new Error("Transaction journal disappeared before registration readback.");
  return { hash, ...completed.result };
}

export async function reassessListing(
  provider: Eip1193Provider,
  account: `0x${string}`,
  listingId: number,
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<TransactionResult> {
  const reconciled = await reconcilePendingWrite(onPhase, onSubmitted);
  if (reconciled) {
    if (reconciled.pending.functionName === "reassess") return reconciled.result;
    throw new Error(`Recovered ${reconciled.pending.functionName} transaction ${reconciled.pending.hash}; no new write was sent.`);
  }
  const before = await getAssessmentCount(listingId);
  const hash = await finalizedWrite(
    provider,
    account,
    "reassess",
    [BigInt(listingId)],
    { before, listingId },
    onPhase,
    onSubmitted,
  );
  onPhase?.("readback");
  const completed = await completePendingReadback(verifyPendingReadback);
  if (!completed) throw new Error("Transaction journal disappeared before reassessment readback.");
  return { hash, ...completed.result };
}
