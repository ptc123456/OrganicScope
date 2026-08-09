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
}

export interface Assessment {
  listing_id: number;
  revision_index: number;
  outcome: Outcome;
  listing_url: string;
  nop_id: string;
  listing_title: string;
  listing_brand: string;
  listing_sku: string;
  organic_claim: string;
  product_basis: string;
  operation_name: string;
  operation_status: string;
  operation_status_effective_date: string;
  scope_name: string;
  scope_status: string;
  scope_effective_date: string;
  certified_product_summary: string;
  certifier: string;
  official_revision: string;
  identity_match: "MATCH" | "MISMATCH" | "AMBIGUOUS" | "";
  product_mapping: "MATCH" | "MISMATCH" | "AMBIGUOUS" | "";
  history_relation: "INITIAL" | "UNCHANGED" | "MATERIAL_CHANGE" | "AMBIGUOUS";
  mapping_basis: string;
  explanation: string;
  evidence_complete: boolean;
  listing_fingerprint: string;
  usda_evidence_fingerprint: string;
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
