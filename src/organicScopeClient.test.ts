import { describe, expect, it } from "vitest";
import { extractReturnedListingId } from "./organicScopeClient";

describe("registration return decoding", () => {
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
});
