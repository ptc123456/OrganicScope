export const OUTCOMES = [
  "SUPPORTED_BY_RECORD",
  "OPERATION_IDENTITY_MISMATCH",
  "STATUS_INVALID",
  "SCOPE_OR_PRODUCT_MISMATCH",
  "PRODUCT_MAPPING_AMBIGUOUS",
  "UNRESOLVED",
] as const;

export type Outcome = (typeof OUTCOMES)[number];

export interface ListingRecord {
  listing_url: string;
  nop_id: string;
  seller_name: string;
  product_name: string;
  sku_variant: string;
  organic_claim: string;
  claim_fingerprint: string;
}

export interface Assessment {
  listing_id: number;
  revision_index: number;
  outcome: Outcome;
  listing_url: string;
  nop_id: string;
  claim_fingerprint: string;
  operation_status: string;
  operation_status_effective_date: string;
  scope_name: string;
  scope_status: string;
  scope_effective_date: string;
  official_revision: string;
  identity_match: "MATCH" | "MISMATCH" | "AMBIGUOUS" | "";
  product_mapping: "MATCH" | "MISMATCH" | "AMBIGUOUS" | "";
  publisher_binding: "CLAIMED_SELLER" | "CERTIFIED_OPERATION" | "MISMATCH" | "AMBIGUOUS" | "";
  history_relation: "INITIAL" | "UNCHANGED" | "MATERIAL_CHANGE" | "AMBIGUOUS";
  explanation: string;
  evidence_complete: boolean;
  assessed_at: number;
  expires_at: number;
  decision_fingerprint: string;
  consensus_fingerprint: string;
}

export interface ListingBundle {
  id: number;
  listing: ListingRecord;
  current: Assessment;
  history: Assessment[];
  eligible: boolean;
}

export interface TransactionResult {
  hash: `0x${string}`;
  listingId: number;
  changed: boolean;
}
