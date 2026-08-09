export type PendingTransaction = {
  hash: `0x${string}`;
  functionName: "register_and_assess" | "reassess";
  account: `0x${string}`;
  contractAddress: `0x${string}`;
  chainId: number;
  startedAt: string;
  expected: {
    before: number;
    listingId?: number;
    listingUrl?: string;
    nopId?: string;
    sellerName?: string;
    productName?: string;
    skuVariant?: string;
    organicClaim?: string;
  };
};

export const PENDING_TRANSACTION_KEY = "organicscope.pending-write.v2";

function isPendingTransaction(value: unknown): value is PendingTransaction {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<PendingTransaction>;
  const expected = item.expected;
  const baseValid = /^0x[0-9a-f]+$/i.test(item.hash ?? "")
    && (item.functionName === "register_and_assess" || item.functionName === "reassess")
    && /^0x[0-9a-f]{40}$/i.test(item.account ?? "")
    && /^0x[0-9a-f]{40}$/i.test(item.contractAddress ?? "")
    && Number.isSafeInteger(item.chainId)
    && (item.chainId ?? 0) > 0
    && typeof item.startedAt === "string"
    && Boolean(expected)
    && Number.isSafeInteger(expected?.before)
    && (expected?.before ?? -1) >= 0;
  if (!baseValid || !expected) return false;
  if (item.functionName === "reassess") {
    return Number.isSafeInteger(expected.listingId) && (expected.listingId ?? 0) >= 1;
  }
  return typeof expected.listingUrl === "string"
    && typeof expected.nopId === "string"
    && typeof expected.sellerName === "string"
    && typeof expected.productName === "string"
    && typeof expected.skuVariant === "string"
    && typeof expected.organicClaim === "string";
}

export function loadPendingTransaction(storage: Storage = window.localStorage): PendingTransaction | null {
  const raw = storage.getItem(PENDING_TRANSACTION_KEY);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isPendingTransaction(parsed)) return parsed;
  } catch {
    // The explicit error below keeps malformed persistence fail-closed.
  }
  throw new Error("The saved transaction journal is malformed. Inspect and clear it before submitting another write.");
}

export function savePendingTransaction(value: PendingTransaction, storage: Storage = window.localStorage): void {
  storage.setItem(PENDING_TRANSACTION_KEY, JSON.stringify(value));
}

export function clearPendingTransaction(storage: Storage = window.localStorage): void {
  storage.removeItem(PENDING_TRANSACTION_KEY);
}

export function pendingMatchesRequest(
  pending: PendingTransaction,
  request: Pick<PendingTransaction, "functionName"> & {
    listingId?: number;
    listingUrl?: string;
    nopId?: string;
    sellerName?: string;
    productName?: string;
    skuVariant?: string;
    organicClaim?: string;
  },
): boolean {
  if (pending.functionName !== request.functionName) return false;
  if (request.functionName === "reassess") {
    return pending.expected.listingId === request.listingId;
  }
  return pending.expected.listingUrl === request.listingUrl
    && pending.expected.nopId === request.nopId
    && pending.expected.sellerName === request.sellerName
    && pending.expected.productName === request.productName
    && pending.expected.skuVariant === request.skuVariant
    && pending.expected.organicClaim === request.organicClaim;
}

export function isFinalizedOrThrowTerminal(
  status: string,
  storage: Storage = window.localStorage,
): boolean {
  if (status === "FINALIZED") return true;
  if (status === "CANCELED") {
    clearPendingTransaction(storage);
    throw new Error(`Transaction ended with terminal status ${status}.`);
  }
  return false;
}

export function guardReceiptBeforeReadback(
  receipt: { finalized: boolean; consensusSucceeded: boolean | null; executionSucceeded: boolean | null },
  storage: Storage = window.localStorage,
): void {
  if (!receipt.finalized) throw new Error("Transaction did not reach FINALIZED.");
  if (receipt.consensusSucceeded === null) {
    throw new Error("Transaction receipt shape is unknown; its journal was retained.");
  }
  if (!receipt.consensusSucceeded) {
    clearPendingTransaction(storage);
    throw new Error("Transaction finalized without validator agreement.");
  }
  if (receipt.executionSucceeded === null) {
    throw new Error("Transaction receipt shape is unknown; its journal was retained.");
  }
  if (!receipt.executionSucceeded) {
    clearPendingTransaction(storage);
    throw new Error("Transaction finalized with an execution error.");
  }
}

export function didAppendAssessment(before: number, after: number): boolean {
  if (after !== before && after !== before + 1) {
    throw new Error("Finalized reassessment has no exact append-or-noop readback.");
  }
  return after === before + 1;
}

export async function completePendingReadback<T>(
  readback: (pending: PendingTransaction) => Promise<T>,
  storage: Storage = window.localStorage,
): Promise<{ pending: PendingTransaction; result: T } | null> {
  const pending = loadPendingTransaction(storage);
  if (!pending) return null;
  const result = await readback(pending);
  clearPendingTransaction(storage);
  return { pending, result };
}
