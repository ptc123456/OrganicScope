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
  publisher_binding: "CLAIMED_SELLER",
  history_relation: "INITIAL",
  explanation: "Supported by both public sources.",
  evidence_complete: true,
  assessed_at: 1786406400,
  expires_at: 1787011200,
  decision_fingerprint: "de08459add389de0c5136316c87d56724f2ee9ea3c54a929754b1a4310186d30",
  consensus_fingerprint: "ecfc1ad55ecae67ae0767d638147bf2d60dd6f667831746a8254f601247b6d82",
};

const appended: Assessment = {
  ...assessment,
  revision_index: 1,
  official_revision: "2026-08-09",
  history_relation: "MATERIAL_CHANGE",
  assessed_at: 1786492800,
  expires_at: 1787097600,
  decision_fingerprint: "9519fe676fe132f08a3e6253d6c9e59629c3fe5241d6fe25b1dbf125de49b214",
  consensus_fingerprint: "2680d8cb6968783cbbad0a6ff41d8b60f097c4b640c51b2fd475cbbbacb9244d",
};

const renewed: Assessment = {
  ...assessment,
  revision_index: 1,
  history_relation: "UNCHANGED",
  assessed_at: 1786492800,
  expires_at: 1787097600,
  consensus_fingerprint: "c2e8fa14a5a341911f9af7fe2d31701f2f30e409f118da670ea7095631635a85",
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
    "verifies the read-only live Studionet receipts and authoritative state",
    async () => {
      const client = createClient({ chain: studionet });
      const address = "0x2795257A0BF9B071577cb59d2F4d5fAc7E063d9c" as const;
      const [registration, reassessment] = await Promise.all([
        client.getTransaction({
          hash: "0xd524e1736b6aa161c2dcae4172d934d04af1fe062fd2d2740f2165373275df17" as Hash,
        }),
        client.getTransaction({
          hash: "0xcdbaaea73355c454845a8786d7c4bfa91e87f19b6ac0c3a0c5cb5a09cadab11c" as Hash,
        }),
      ]);
      expect(registration.statusName).toBe("FINALIZED");
      expect(reassessment.statusName).toBe("FINALIZED");
      expect(normalizeFinalizedReceipt(registration)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(normalizeFinalizedReceipt(reassessment)).toEqual({
        consensusSucceeded: true,
        executionSucceeded: true,
      });
      expect(extractReturnedListingId(registration)).toBe(1);
      expect(extractReturnedRevisionIndex(reassessment)).toBe(1);

      const [total, listingRaw, count, firstRaw, secondRaw, eligible] = await Promise.all([
        client.readContract({ address, functionName: "get_total_listings", args: [] }),
        client.readContract({ address, functionName: "get_listing", args: [1n] }),
        client.readContract({ address, functionName: "get_assessment_count", args: [1n] }),
        client.readContract({ address, functionName: "get_assessment", args: [1n, 0n] }),
        client.readContract({ address, functionName: "get_assessment", args: [1n, 1n] }),
        client.readContract({ address, functionName: "get_marketplace_eligibility", args: [1n] }),
      ]);
      const liveListing = await validateListingRecord(JSON.parse(String(listingRaw)));
      const first = await validateAssessmentRecord(JSON.parse(String(firstRaw)), 1, 0);
      const second = await validateAssessmentRecord(JSON.parse(String(secondRaw)), 1, 1);
      const bundle = validateListingBundleRecords(1, liveListing, [first, second], eligible);

      expect(Number(total)).toBe(1);
      expect(Number(count)).toBe(2);
      expect(bundle.eligible).toBe(true);
      expect(first.publisher_binding).toBe("CERTIFIED_OPERATION");
      expect(second.publisher_binding).toBe("CLAIMED_SELLER");
      expect(second.assessed_at).toBeGreaterThan(first.assessed_at);
      expect(second.expires_at).toBeGreaterThan(first.expires_at);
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
