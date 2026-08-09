import { beforeEach, describe, expect, it } from "vitest";
import {
  clearPendingTransaction,
  loadPendingTransaction,
  PENDING_TRANSACTION_KEY,
  savePendingTransaction,
} from "./transactionJournal";

const pending = {
  hash: "0x1234567890abcdef" as `0x${string}`,
  functionName: "register_and_assess",
  account: "0x277bf20771129ae224042d23b0311c1ac5a9ac1b",
  startedAt: "2026-08-09T00:00:00.000Z",
};

describe("transaction journal", () => {
  beforeEach(() => window.localStorage.clear());

  it("persists the hash needed to resume after a restart", () => {
    savePendingTransaction(pending);
    expect(loadPendingTransaction()).toEqual(pending);
  });

  it("fails closed on malformed persisted state", () => {
    window.localStorage.setItem(PENDING_TRANSACTION_KEY, "not-json");
    expect(loadPendingTransaction()).toBeNull();
  });

  it("clears only after terminal reconciliation", () => {
    savePendingTransaction(pending);
    clearPendingTransaction();
    expect(loadPendingTransaction()).toBeNull();
  });
});
