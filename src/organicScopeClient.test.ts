import { describe, expect, it } from "vitest";
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type { Hash } from "genlayer-js/types";
import {
  extractReturnedListingId,
  extractReturnedRevisionIndex,
  listingMatchesRegistrationIntent,
  normalizeFinalizedReceipt,
  normalizeFrozenField,
  validateFrozenClaimFields,
  validateAssessmentRecord,
  validateListingBundleRecords,
  validateListingRecord,
} from "./organicScopeClient";
import type { Assessment, ListingRecord } from "./types";

const listing: ListingRecord = {
  listing_url: "https://wildlyorganic.com/products/popcorn-oil-butter-alternative",
  nop_id: "9092131601",
  seller_name: "Wildly Organic",
  product_name: "Butter Alternative",
  sku_variant: "BALT14",
  organic_claim: "USDA Certified Organic",
  claim_fingerprint: "d247c5e1f8d040beccb7321fdcc05f3caf88a3b1e55c724691553ac0f9797de0",
};

const assessment: Assessment = {
  listing_id: 1,
  revision_index: 0,
  outcome: "SUPPORTED_BY_RECORD",
  listing_url: listing.listing_url,
  nop_id: listing.nop_id,
  claim_fingerprint: listing.claim_fingerprint,
  operation_status: "CERTIFIED",
  operation_status_effective_date: "2022-02-14",
  scope_name: "HANDLING",
  scope_status: "CERTIFIED",
  scope_effective_date: "2022-07-15",
  official_revision: "2026-06-09",
  identity_match: "MATCH",
  product_mapping: "MATCH",
  history_relation: "INITIAL",
  explanation: "Supported by both public sources.",
  evidence_complete: true,
  decision_fingerprint: "d97d0c1b1a59f2ddbcdedb78a14d63323a05f12178b22a2859125714ee6fed8e",
  consensus_fingerprint: "d631c2a91e154b9fc14388a7dc1e92038a481f490ccd38fb449a2c7cb166119a",
};

const appended: Assessment = {
  ...assessment,
  revision_index: 1,
  official_revision: "2026-08-09",
  history_relation: "MATERIAL_CHANGE",
  decision_fingerprint: "063fc77d32537ba87d515a540f953caaeae5564fd98ae080d9758b2e168b1f01",
  consensus_fingerprint: "5bb026d1f10826a5bd635094ca8a144dba8ed7f132f56f8c35c286dfeb2f1893",
};

describe("registration return decoding", () => {
  it("accepts the sanitized real Studionet 1.1.8 receipt shape", () => {
    const receipt = {
      statusName: "FINALIZED",
      result_name: "MAJORITY_AGREE",
      consensus_data: {
        leader_receipt: [
          {
            mode: "leader",
            execution_result: "SUCCESS",
            result: { status: "return", payload: { readable: "1" } },
          },
          {
            mode: "validator",
            execution_result: "ERROR",
            result: { status: "contract_error", payload: "idle" },
          },
        ],
      },
    };
    expect(normalizeFinalizedReceipt(receipt)).toEqual({
      consensusSucceeded: true,
      executionSucceeded: true,
    });
    expect(extractReturnedListingId(receipt)).toBe(1);
  });

  it("fails closed on unknown or incomplete receipt shapes", () => {
    expect(normalizeFinalizedReceipt({ statusName: "FINALIZED" })).toEqual({
      consensusSucceeded: null,
      executionSucceeded: null,
    });
    expect(normalizeFinalizedReceipt({
      result_name: "MAJORITY_AGREE",
      consensus_data: { leader_receipt: [{ mode: "leader", execution_result: "SUCCESS" }] },
    })).toEqual({ consensusSucceeded: true, executionSucceeded: null });
  });

  it("rejects a recognized consensus alias combined with an unknown alias", () => {
    expect(normalizeFinalizedReceipt({
      resultName: "FUTURE_UNKNOWN_ALIAS",
      result_name: "MAJORITY_AGREE",
    }).consensusSucceeded).toBeNull();
  });

  it.each([6, {}, false])("rejects a recognized consensus alias combined with invalid %j", (invalid) => {
    expect(normalizeFinalizedReceipt({
      resultName: invalid,
      result_name: "MAJORITY_AGREE",
    }).consensusSucceeded).toBeNull();
  });

  it("accepts equal recognized consensus aliases", () => {
    expect(normalizeFinalizedReceipt({
      resultName: "MAJORITY_AGREE",
      result_name: "MAJORITY_AGREE",
    }).consensusSucceeded).toBe(true);
  });

  it("rejects conflicting recognized consensus aliases", () => {
    expect(normalizeFinalizedReceipt({
      resultName: "MAJORITY_DISAGREE",
      result_name: "MAJORITY_AGREE",
    }).consensusSucceeded).toBeNull();
  });

  it.runIf(import.meta.env.VITE_LIVE_RECEIPT_PROBE === "1")(
    "normalizes the read-only live Studionet registration receipt",
    async () => {
      const receipt = await createClient({ chain: studionet }).getTransaction({
        hash: "0x145357cb536165d5bd73de99c36ca70c7a94e141df859f0c1ec332a5f84cb7fb" as Hash,
      });
      expect(receipt.statusName).toBe("FINALIZED");
      expect(normalizeFinalizedReceipt(receipt)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(extractReturnedListingId(receipt)).toBe(1);
    },
  );

  it("decodes the exact live readable return envelope", () => {
    expect(extractReturnedListingId({
      consensus_data: {
        leader_receipt: [{
          mode: "leader",
          execution_result: "SUCCESS",
          result: {
            status: "return",
            payload: { readable: "7" },
          },
        }],
      },
    })).toBe(7);
  });

  it("uses the leader receipt instead of a post-quorum validator", () => {
    expect(extractReturnedListingId({
      consensus_data: {
        leader_receipt: [
          { mode: "validator", execution_result: "ERROR", result: { status: "error", payload: null } },
          { mode: "leader", execution_result: "SUCCESS", result: { status: "return", payload: { readable: "12" } } },
        ],
      },
    })).toBe(12);
  });

  it.each([
    {},
    { consensus_data: { leader_receipt: [] } },
    { consensus_data: { leader_receipt: [{ mode: "validator", execution_result: "SUCCESS", result: { status: "return", payload: { readable: "1" } } }] } },
    { consensus_data: { leader_receipt: [{ mode: "leader", execution_result: "ERROR", result: { status: "return", payload: { readable: "1" } } }] } },
    { consensus_data: { leader_receipt: [{ mode: "leader", execution_result: "SUCCESS", result: { status: "rollback", payload: { readable: "1" } } }] } },
    { consensus_data: { leader_receipt: [{ mode: "leader", execution_result: "SUCCESS", result: { status: "return", payload: { readable: " 1" } } }] } },
    { consensus_data: { leader_receipt: [{ mode: "leader", execution_result: "SUCCESS", result: { status: "return", payload: { readable: "0" } } }] } },
  ])("rejects a malformed or non-return envelope", (receipt) => {
    expect(() => extractReturnedListingId(receipt)).toThrow("valid listing ID");
  });

  it("decodes no-op and appended reassessment revision indices", () => {
    const receipt = (readable: string) => ({
      consensus_data: {
        leader_receipt: [{
          mode: "leader",
          execution_result: "SUCCESS",
          result: { status: "return", payload: { readable } },
        }],
      },
    });
    expect(extractReturnedRevisionIndex(receipt("0"))).toBe(0);
    expect(extractReturnedRevisionIndex(receipt("1"))).toBe(1);
  });
});

describe("authoritative readback validation", () => {
  it("accepts a fully linked initial bundle", async () => {
    const checkedListing = await validateListingRecord(listing);
    const checkedAssessment = await validateAssessmentRecord(assessment, 1, 0);
    expect(validateListingBundleRecords(1, checkedListing, [checkedAssessment], true).current).toEqual(checkedAssessment);
  });

  it("rejects a wrong claim fingerprint and unexpected schema", async () => {
    await expect(validateListingRecord({ ...listing, claim_fingerprint: "0".repeat(64) }))
      .rejects.toThrow("does not match");
    await expect(validateListingRecord({ ...listing, injected: true }))
      .rejects.toThrow("unexpected schema");
  });

  it("reproduces the contract fingerprint for non-ASCII frozen fields", async () => {
    await expect(validateListingRecord({
      ...listing,
      seller_name: "Café Organic",
      claim_fingerprint: "be8fd4116a366fbf0249d7e0abcdc56ab6955ecfa0d4c0f437240ffcc3b5911b",
    })).resolves.toMatchObject({ seller_name: "Café Organic" });
  });

  it.each(["\u0085", "\u001c", "\ufeff"])(
    "uses the contract whitespace boundary for journal and readback: %j",
    async (separator) => {
      const sellerName = normalizeFrozenField(`Wildly${separator}Organic`);
      const checked = await validateListingRecord(listing);
      expect(sellerName).toBe("Wildly Organic");
      expect(listingMatchesRegistrationIntent({
        before: 0,
        listingUrl: listing.listing_url,
        nopId: listing.nop_id,
        sellerName,
        productName: listing.product_name,
        skuVariant: listing.sku_variant,
        organicClaim: listing.organic_claim,
      }, checked)).toBe(true);
    },
  );

  it("rejects malformed assessment semantics and fingerprints", async () => {
    await expect(validateAssessmentRecord({ ...assessment, evidence_complete: false }, 1, 0))
      .rejects.toThrow("outcome conflicts");
    await expect(validateAssessmentRecord({ ...assessment, decision_fingerprint: "0".repeat(64) }, 1, 0))
      .rejects.toThrow("invalid decision or consensus fingerprint");
  });

  it("rejects cross-linked IDs, empty history, and eligibility conflicts", () => {
    expect(() => validateListingBundleRecords(1, listing, [{ ...assessment, listing_id: 2 }], true))
      .toThrow("cross-linked");
    expect(() => validateListingBundleRecords(1, listing, [], false))
      .toThrow("empty history");
    expect(() => validateListingBundleRecords(1, listing, [assessment], false))
      .toThrow("eligibility conflicts");
  });

  it("accepts exact no-op state and one valid appended revision", async () => {
    const first = await validateAssessmentRecord(assessment, 1, 0);
    const second = await validateAssessmentRecord(appended, 1, 1);
    expect(validateListingBundleRecords(1, listing, [first], true).history).toHaveLength(1);
    expect(validateListingBundleRecords(1, listing, [first, second], true).current.revision_index).toBe(1);
  });
});

describe("frozen claim Unicode limits", () => {
  it.each([
    ["seller", 160, (value: string) => validateFrozenClaimFields(value, "Product", "", "Organic")],
    ["product", 240, (value: string) => validateFrozenClaimFields("Seller", value, "", "Organic")],
    ["SKU", 120, (value: string) => validateFrozenClaimFields("Seller", "Product", value, "Organic")],
    ["claim", 600, (value: string) => validateFrozenClaimFields("Seller", "Product", "", value)],
  ])("accepts %s at exactly %i non-BMP code points", (_label, limit, validate) => {
    expect(() => validate("😀".repeat(limit))).not.toThrow();
  });

  it.each([
    ["seller", 160, (value: string) => validateFrozenClaimFields(value, "Product", "", "Organic")],
    ["product", 240, (value: string) => validateFrozenClaimFields("Seller", value, "", "Organic")],
    ["SKU", 120, (value: string) => validateFrozenClaimFields("Seller", "Product", value, "Organic")],
    ["claim", 600, (value: string) => validateFrozenClaimFields("Seller", "Product", "", value)],
  ])("rejects %s above its %i-code-point limit", (_label, limit, validate) => {
    expect(() => validate("😀".repeat(limit + 1))).toThrow("Unicode characters");
  });
});
