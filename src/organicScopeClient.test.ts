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
  publisher_binding: "ACCEPTED_SELLER_OR_OPERATION",
  history_relation: "INITIAL",
  explanation: "Supported by both public sources.",
  evidence_complete: true,
  assessed_at: 1786406400,
  expires_at: 1787011200,
  decision_fingerprint: "76e5cd4c1571fedc9dee7a817427195ae425f777c1d61cfa40c59b043db3d3f1",
  consensus_fingerprint: "121142f7d2521a8e63eb113972d3e2e7d0e1431e10f2fe4ca83218c8462be436",
};

const appended: Assessment = {
  ...assessment,
  revision_index: 1,
  official_revision: "2026-08-09",
  history_relation: "MATERIAL_CHANGE",
  assessed_at: 1786492800,
  expires_at: 1787097600,
  decision_fingerprint: "248d26fefbc085b261b82b1b34dbc984501b4f79f486e12c4fab0afddc812001",
  consensus_fingerprint: "0efbf23597dce904f975b5daf09082c2c121f4ca75a45b82b9f279a856040017",
};

const renewed: Assessment = {
  ...assessment,
  revision_index: 1,
  history_relation: "UNCHANGED",
  assessed_at: 1786492800,
  expires_at: 1787097600,
  consensus_fingerprint: "87f050185d7923e76a046878f894b6f015673c029769be70a915ca5f2e272967",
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
    "verifies replacement receipts and canonical unchanged state read-only",
    async () => {
      const client = createClient({ chain: studionet });
      const address = "0x5a6d96C9eb13Be7CBf872801ecDb76FeEaDbdDFB" as const;
      const [registration, reassessment, currentReassessment, secondRegistration, finalReassessment] = await Promise.all([
        client.getTransaction({
          hash: "0x1a4b2c57cdbb2c442bdb2ce769dbd57213f149fe5d38c0ca74a88e87874f5fe0" as Hash,
        }),
        client.getTransaction({
          hash: "0xe8e02996319479c4444d98ecff78711e52239a8e2b594256914ea54ea415f9c1" as Hash,
        }),
        client.getTransaction({
          hash: "0x208a8eab3205fce69e133a8ed6e516000629c9b8922bfeea693e24822086ea14" as Hash,
        }),
        client.getTransaction({
          hash: "0x54d10132d2edc51b37f3dc0583dcf890d0c8c328989cb8516a579f1d9c019a5c" as Hash,
        }),
        client.getTransaction({
          hash: "0xc1a95211450c60a9d8f2f3028f78e8512d91b5236e83c5029ae09da8be133b42" as Hash,
        }),
      ]);
      expect(registration.statusName).toBe("FINALIZED");
      expect(reassessment.statusName).toBe("FINALIZED");
      expect(currentReassessment.statusName).toBe("FINALIZED");
      expect(secondRegistration.statusName).toBe("FINALIZED");
      expect(finalReassessment.statusName).toBe("FINALIZED");
      expect(normalizeFinalizedReceipt(registration)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(normalizeFinalizedReceipt(reassessment)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(normalizeFinalizedReceipt(currentReassessment)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(normalizeFinalizedReceipt(secondRegistration)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(normalizeFinalizedReceipt(finalReassessment)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(extractReturnedListingId(registration)).toBe(1);
      expect(extractReturnedRevisionIndex(reassessment)).toBe(1);
      expect(extractReturnedRevisionIndex(currentReassessment)).toBe(2);
      expect(extractReturnedListingId(secondRegistration)).toBe(2);
      expect(extractReturnedRevisionIndex(finalReassessment)).toBe(1);

      const [total, listingRaw, count, firstRaw, secondRaw, thirdRaw, eligible, secondListingRaw, secondCount, secondInitialRaw, secondCurrentRaw, secondEligible] = await Promise.all([
        client.readContract({ address, functionName: "get_total_listings", args: [] }),
        client.readContract({ address, functionName: "get_listing", args: [1n] }),
        client.readContract({ address, functionName: "get_assessment_count", args: [1n] }),
        client.readContract({ address, functionName: "get_assessment", args: [1n, 0n] }),
        client.readContract({ address, functionName: "get_assessment", args: [1n, 1n] }),
        client.readContract({ address, functionName: "get_assessment", args: [1n, 2n] }),
        client.readContract({ address, functionName: "get_marketplace_eligibility", args: [1n] }),
        client.readContract({ address, functionName: "get_listing", args: [2n] }),
        client.readContract({ address, functionName: "get_assessment_count", args: [2n] }),
        client.readContract({ address, functionName: "get_assessment", args: [2n, 0n] }),
        client.readContract({ address, functionName: "get_assessment", args: [2n, 1n] }),
        client.readContract({ address, functionName: "get_marketplace_eligibility", args: [2n] }),
      ]);
      const liveListing = await validateListingRecord(JSON.parse(String(listingRaw)));
      const first = await validateAssessmentRecord(JSON.parse(String(firstRaw)), 1, 0);
      const second = await validateAssessmentRecord(JSON.parse(String(secondRaw)), 1, 1);
      const third = await validateAssessmentRecord(JSON.parse(String(thirdRaw)), 1, 2);
      const bundle = validateListingBundleRecords(1, liveListing, [first, second, third], eligible);
      const secondListing = await validateListingRecord(JSON.parse(String(secondListingRaw)));
      const secondInitial = await validateAssessmentRecord(JSON.parse(String(secondInitialRaw)), 2, 0);
      const secondCurrent = await validateAssessmentRecord(JSON.parse(String(secondCurrentRaw)), 2, 1);
      const secondBundle = validateListingBundleRecords(2, secondListing, [secondInitial, secondCurrent], secondEligible);

      expect(Number(total)).toBe(2);
      expect(Number(count)).toBe(3);
      expect(Number(secondCount)).toBe(2);
      const expectedEligibility = third.outcome === "SUPPORTED_BY_RECORD"
        && third.evidence_complete
        && third.publisher_binding === "ACCEPTED_SELLER_OR_OPERATION"
        && Math.floor(Date.now() / 1000) < third.expires_at;
      expect(bundle.eligible).toBe(expectedEligibility);
      expect(first.publisher_binding).toBe("ACCEPTED_SELLER_OR_OPERATION");
      expect(second.publisher_binding).toBe("ACCEPTED_SELLER_OR_OPERATION");
      expect(third.history_relation).toBe("UNCHANGED");
      expect(third.decision_fingerprint).toBe(first.decision_fingerprint);
      expect(third.assessed_at).toBeGreaterThan(second.assessed_at);
      expect(third.expires_at).toBeGreaterThan(second.expires_at);
      expect(secondBundle.current.history_relation).toBe("UNCHANGED");
      expect(secondBundle.current.decision_fingerprint).toBe(secondInitial.decision_fingerprint);
      expect(secondBundle.current.assessed_at).toBeGreaterThan(secondInitial.assessed_at);
      expect(secondBundle.eligible).toBe(true);
    },
    30_000,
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

  it("decodes initial and appended reassessment revision indices", () => {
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
    await expect(validateAssessmentRecord({ ...assessment, publisher_binding: "MISMATCH" }, 1, 0))
      .rejects.toThrow("outcome conflicts");
    await expect(validateAssessmentRecord({ ...assessment, expires_at: assessment.expires_at + 1 }, 1, 0))
      .rejects.toThrow("timestamp or expiry");
    await expect(validateAssessmentRecord({ ...assessment, publisher_binding: "AMBIGUOUS" }, 1, 0))
      .rejects.toThrow("completeness conflicts");
  });

  it("rejects cross-linked IDs, empty history, and eligibility conflicts", () => {
    expect(() => validateListingBundleRecords(1, listing, [{ ...assessment, listing_id: 2 }], true))
      .toThrow("cross-linked");
    expect(() => validateListingBundleRecords(1, listing, [], false))
      .toThrow("empty history");
    expect(() => validateListingBundleRecords(1, listing, [{ ...assessment, outcome: "OPERATION_IDENTITY_MISMATCH", publisher_binding: "MISMATCH" }], true))
      .toThrow("eligibility conflicts");
  });

  it("accepts timestamp renewal and one material appended revision", async () => {
    const first = await validateAssessmentRecord(assessment, 1, 0);
    const renewal = await validateAssessmentRecord(renewed, 1, 1);
    const second = await validateAssessmentRecord(appended, 1, 1);
    expect(validateListingBundleRecords(1, listing, [first, renewal], true).history).toHaveLength(2);
    expect(validateListingBundleRecords(1, listing, [first, second], true).current.revision_index).toBe(1);
  });

  it("accepts fail-closed eligibility after a supported assessment expires", () => {
    expect(validateListingBundleRecords(1, listing, [assessment], false).eligible).toBe(false);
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
