import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  completePendingReadback,
  didAppendAssessment,
  guardReceiptBeforeReadback,
  isFinalizedOrThrowTerminal,
  loadPendingTransaction,
  PENDING_TRANSACTION_KEY,
  pendingMatchesRequest,
  savePendingTransaction,
  type PendingTransaction,
} from "./transactionJournal";

const pending: PendingTransaction = {
  hash: "0x1234567890abcdef",
  functionName: "register_and_assess",
  account: "0x277bf20771129ae224042d23b0311c1ac5a9ac1b",
  contractAddress: "0x1111111111111111111111111111111111111111",
  chainId: 61999,
  startedAt: "2026-08-09T00:00:00.000Z",
  expected: {
    before: 0,
    listingUrl: "https://example.com/product",
    nopId: "9092131601",
    sellerName: "Example Seller",
    productName: "Example Product",
    skuVariant: "SKU-1",
    organicClaim: "USDA Certified Organic",
  },
};

describe("transaction journal", () => {
  beforeEach(() => window.localStorage.clear());

  it("persists the hash and readback intent needed after restart", () => {
    savePendingTransaction(pending);
    expect(loadPendingTransaction()).toEqual(pending);
  });

  it("blocks a new write when persisted state is malformed", () => {
    window.localStorage.setItem(PENDING_TRANSACTION_KEY, "not-json");
    expect(() => loadPendingTransaction()).toThrow("journal is malformed");

    window.localStorage.setItem(PENDING_TRANSACTION_KEY, JSON.stringify({
      ...pending,
      functionName: "reassess",
      expected: { before: 1 },
    }));
    expect(() => loadPendingTransaction()).toThrow("journal is malformed");
  });

  it("retains the hash when authoritative readback fails", async () => {
    savePendingTransaction(pending);
    await expect(completePendingReadback(async () => {
      throw new Error("transient RPC failure");
    })).rejects.toThrow("transient RPC failure");
    expect(loadPendingTransaction()).toEqual(pending);
  });

  it("retains the hash while finality is unresolved", () => {
    savePendingTransaction(pending);
    expect(() => guardReceiptBeforeReadback({ finalized: false, consensusSucceeded: false, executionSucceeded: false })).toThrow("FINALIZED");
    expect(loadPendingTransaction()).toEqual(pending);
  });

  it("retains the hash when finalized receipt interpretation is unknown", () => {
    savePendingTransaction(pending);
    expect(() => guardReceiptBeforeReadback({ finalized: true, consensusSucceeded: null, executionSucceeded: null }))
      .toThrow("receipt shape is unknown");
    expect(loadPendingTransaction()).toEqual(pending);
  });

  it("clears a known consensus failure even when execution data is unavailable", () => {
    savePendingTransaction(pending);
    expect(() => guardReceiptBeforeReadback({ finalized: true, consensusSucceeded: false, executionSucceeded: null }))
      .toThrow("validator agreement");
    expect(loadPendingTransaction()).toBeNull();
  });

  it("clears a terminal failed transaction so it cannot be mistaken for pending", () => {
    savePendingTransaction(pending);
    expect(() => guardReceiptBeforeReadback({ finalized: true, consensusSucceeded: false, executionSucceeded: false })).toThrow("validator agreement");
    expect(loadPendingTransaction()).toBeNull();
  });

  it("retains a successful finalized hash until readback completes", () => {
    savePendingTransaction(pending);
    guardReceiptBeforeReadback({ finalized: true, consensusSucceeded: true, executionSucceeded: true });
    expect(loadPendingTransaction()).toEqual(pending);
  });

  it("clears the hash only after authoritative readback succeeds", async () => {
    savePendingTransaction(pending);
    const readback = vi.fn().mockResolvedValue(1);
    await expect(completePendingReadback(readback)).resolves.toEqual({ pending, result: 1 });
    expect(readback).toHaveBeenCalledWith(pending);
    expect(loadPendingTransaction()).toBeNull();
  });

  it("rejects an unchanged assessment count because renewal must append", () => {
    expect(() => didAppendAssessment(1, 1)).toThrow("appended-revision");
  });

  it("accepts exactly one appended reassessment", () => {
    expect(didAppendAssessment(1, 2)).toBe(true);
  });

  it("rejects ambiguous reassessment counts", () => {
    expect(() => didAppendAssessment(1, 3)).toThrow("appended-revision");
  });

  it("binds recovered registration to the complete frozen claim intent", () => {
    expect(pendingMatchesRequest(pending, {
      functionName: "register_and_assess",
      listingUrl: "https://example.com/product",
      nopId: "9092131601",
      sellerName: "Example Seller",
      productName: "Example Product",
      skuVariant: "SKU-1",
      organicClaim: "USDA Certified Organic",
    })).toBe(true);
    expect(pendingMatchesRequest(pending, {
      functionName: "register_and_assess",
      listingUrl: "https://example.com/product",
      nopId: "9092131601",
      sellerName: "Example Seller",
      productName: "Example Product",
      skuVariant: "SKU-1",
      organicClaim: "Certified Organic",
    })).toBe(false);
  });

  it("does not reuse a recovered reassessment for another listing", () => {
    const reassessment = {
      ...pending,
      functionName: "reassess" as const,
      expected: { before: 1, listingId: 7 },
    };
    expect(pendingMatchesRequest(reassessment, { functionName: "reassess", listingId: 7 })).toBe(true);
    expect(pendingMatchesRequest(reassessment, { functionName: "reassess", listingId: 8 })).toBe(false);
  });

  it("clears a canceled transaction instead of polling forever", () => {
    savePendingTransaction(pending);
    expect(() => isFinalizedOrThrowTerminal("CANCELED")).toThrow("terminal status CANCELED");
    expect(loadPendingTransaction()).toBeNull();
  });

  it.each(["COMMITTING", "UNDETERMINED", "LEADER_TIMEOUT", "VALIDATORS_TIMEOUT"])(
    "retains unresolved transaction status %s",
    (status) => {
      savePendingTransaction(pending);
      expect(isFinalizedOrThrowTerminal(status)).toBe(false);
      expect(loadPendingTransaction()).toEqual(pending);
    },
  );

  it("retains an undetermined hash through later pending and finalized transitions", () => {
    savePendingTransaction(pending);
    expect(isFinalizedOrThrowTerminal("UNDETERMINED")).toBe(false);
    expect(isFinalizedOrThrowTerminal("PENDING")).toBe(false);
    expect(isFinalizedOrThrowTerminal("FINALIZED")).toBe(true);
    expect(loadPendingTransaction()).toEqual(pending);
  });
});
