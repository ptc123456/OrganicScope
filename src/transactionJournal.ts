export interface PendingTransaction {
  hash: `0x${string}`;
  functionName: string;
  account: string;
  startedAt: string;
}

export const PENDING_TRANSACTION_KEY = "organicscope.pending-write.v1";

export function loadPendingTransaction(storage: Storage = window.localStorage): PendingTransaction | null {
  try {
    const raw = storage.getItem(PENDING_TRANSACTION_KEY);
    return raw ? JSON.parse(raw) as PendingTransaction : null;
  } catch {
    return null;
  }
}

export function savePendingTransaction(value: PendingTransaction, storage: Storage = window.localStorage): void {
  storage.setItem(PENDING_TRANSACTION_KEY, JSON.stringify(value));
}

export function clearPendingTransaction(storage: Storage = window.localStorage): void {
  storage.removeItem(PENDING_TRANSACTION_KEY);
}
