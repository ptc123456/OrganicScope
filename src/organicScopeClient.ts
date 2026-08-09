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
  clearPendingTransaction,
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

async function reconcilePendingWrite(onPhase?: (phase: WritePhase) => void): Promise<PendingTransaction | null> {
  const existing = loadPendingTransaction();
  if (!existing) return null;
  onPhase?.("reconciling");
  const receipt = await readClient.waitForTransactionReceipt({
    hash: existing.hash as Hash,
    status: TransactionStatus.FINALIZED,
    interval: 10_000,
    retries: 180,
  });
  if (receipt.statusName !== TransactionStatus.FINALIZED) {
    throw new Error(`Recorded transaction ${existing.hash} did not reach FINALIZED.`);
  }
  clearPendingTransaction();
  if (receipt.resultName !== ConsensusResult.MAJORITY_AGREE) {
    throw new Error(`Recorded transaction reached finality with consensus ${receipt.resultName ?? "unknown"}.`);
  }
  if (receipt.txExecutionResultName !== ExecutionResult.FINISHED_WITH_RETURN) {
    throw new Error("Recorded transaction finalized with an execution error; inspect it before retrying.");
  }
  return existing;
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
  functionName: string,
  args: (string | bigint)[],
  onPhase?: (phase: WritePhase) => void,
): Promise<`0x${string}`> {
  onPhase?.("reconciling");
  const reconciled = await reconcilePendingWrite(onPhase);
  if (reconciled) {
    throw new Error(`Recorded transaction ${reconciled.hash} finalized successfully. No duplicate write was sent; refresh the contract state.`);
  }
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
  savePendingTransaction({ hash: hash as `0x${string}`, functionName, account, startedAt: new Date().toISOString() });
  onPhase?.("pending");
  onPhase?.("consensus");
  const receipt = await readClient.waitForTransactionReceipt({
    hash,
    status: TransactionStatus.FINALIZED,
    interval: 10_000,
    retries: 180,
  });
  if (receipt.statusName !== TransactionStatus.FINALIZED) {
    throw new Error("Transaction did not reach FINALIZED.");
  }
  clearPendingTransaction();
  onPhase?.("finalized");
  if (receipt.resultName !== ConsensusResult.MAJORITY_AGREE) {
    throw new Error(`Validator consensus was ${receipt.resultName ?? "unknown"}.`);
  }
  if (receipt.txExecutionResultName !== ExecutionResult.FINISHED_WITH_RETURN) {
    throw new Error("Leader execution did not finish successfully.");
  }
  return hash as `0x${string}`;
}

export async function registerAndAssess(
  provider: Eip1193Provider,
  account: `0x${string}`,
  listingUrl: string,
  nopId: string,
  onPhase?: (phase: WritePhase) => void,
): Promise<TransactionResult> {
  const before = await getTotalListings();
  const hash = await finalizedWrite(provider, account, "register_and_assess", [listingUrl, nopId], onPhase);
  onPhase?.("readback");
  const after = await getTotalListings();
  if (after <= before) throw new Error("Finalized write has no listing readback.");

  const newIds = Array.from(
    { length: Math.min(after - before, 25) },
    (_, index) => before + index + 1,
  );
  const candidates = await Promise.all(newIds.map(async (id) => ({ id, record: await getListing(id) })));
  const exact = candidates.filter(({ record }) =>
    record.listing_url === listingUrl && record.nop_id === nopId,
  );
  if (exact.length !== 1) {
    throw new Error("Finalized write is ambiguous; enter the returned listing ID manually.");
  }
  await getListingBundle(exact[0].id);
  return { hash, listingId: exact[0].id };
}

export async function reassessListing(
  provider: Eip1193Provider,
  account: `0x${string}`,
  listingId: number,
  onPhase?: (phase: WritePhase) => void,
): Promise<TransactionResult> {
  const before = await getAssessmentCount(listingId);
  const hash = await finalizedWrite(provider, account, "reassess", [BigInt(listingId)], onPhase);
  onPhase?.("readback");
  const after = await getAssessmentCount(listingId);
  if (after !== before + 1) throw new Error("Finalized write has no exact revision readback.");
  await getListingBundle(listingId);
  return { hash, listingId };
}
