import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import {
  TransactionResult as ConsensusResult,
  type Address,
  type Hash,
} from "genlayer-js/types";
import {
  OUTCOMES,
  type Outcome,
  type Assessment,
  type ListingBundle,
  type ListingRecord,
  type TransactionResult,
} from "./types";
import type { Eip1193Provider } from "./walletProviders";
import {
  completePendingReadback,
  didAppendAssessment,
  guardReceiptBeforeReadback,
  isFinalizedOrThrowTerminal,
  loadPendingTransaction,
  pendingMatchesRequest,
  savePendingTransaction,
  type PendingTransaction,
} from "./transactionJournal";

export const STUDIONET = {
  id: studionet.id,
  hexId: `0x${studionet.id.toString(16)}`,
  name: studionet.name,
  rpcUrl: studionet.rpcUrls.default.http[0],
  explorerUrl: "https://explorer-studio.genlayer.com",
} as const;

const configuredAddress = import.meta.env.VITE_CONTRACT_ADDRESS?.trim();
export const CONTRACT_ADDRESS = configuredAddress &&
  /^0x[0-9a-fA-F]{40}$/.test(configuredAddress)
  ? (configuredAddress as Address)
  : null;

const readClient = createClient({ chain: studionet });
const FROZEN_WHITESPACE = /[\u0009-\u000d\u001c-\u001f\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/gu;

export type WritePhase = "reconciling" | "signing" | "pending" | "consensus" | "finalized" | "readback";

export function normalizeFrozenField(value: string): string {
  return value.replace(FROZEN_WHITESPACE, " ").split(" ").filter(Boolean).join(" ");
}

export function validateFrozenClaimFields(
  sellerName: string,
  productName: string,
  skuVariant: string,
  organicClaim: string,
): { sellerName: string; productName: string; skuVariant: string; organicClaim: string } {
  const fields = {
    sellerName: normalizeFrozenField(sellerName),
    productName: normalizeFrozenField(productName),
    skuVariant: normalizeFrozenField(skuVariant),
    organicClaim: normalizeFrozenField(organicClaim),
  };
  const limits: Array<[keyof typeof fields, string, number, number]> = [
    ["sellerName", "Seller name", 2, 160],
    ["productName", "Product name", 2, 240],
    ["skuVariant", "SKU or variant", 0, 120],
    ["organicClaim", "Organic claim", 3, 600],
  ];
  for (const [key, label, minimum, maximum] of limits) {
    const length = Array.from(fields[key]).length;
    if (length < minimum || length > maximum) {
      throw new Error(`${label} must contain ${minimum}-${maximum} Unicode characters after whitespace normalization.`);
    }
  }
  return fields;
}

export function listingMatchesRegistrationIntent(
  expected: PendingTransaction["expected"],
  record: ListingRecord,
): boolean {
  return record.listing_url === expected.listingUrl
    && record.nop_id === expected.nopId
    && record.seller_name === expected.sellerName
    && record.product_name === expected.productName
    && record.sku_variant === expected.skuVariant
    && record.organic_claim === expected.organicClaim;
}

function extractReturnedInteger(receipt: unknown, allowZero: boolean, label: string): number {
  const consensus = receipt && typeof receipt === "object"
    ? (receipt as { consensus_data?: { leader_receipt?: unknown } }).consensus_data
    : undefined;
  const rawReceipts = consensus?.leader_receipt;
  const receipts = Array.isArray(rawReceipts) ? rawReceipts : rawReceipts ? [rawReceipts] : [];
  const leader = receipts.filter((item) => item && typeof item === "object"
    && (item as { mode?: unknown }).mode === "leader"
    && (item as { execution_result?: unknown }).execution_result === "SUCCESS").at(-1);
  const result = leader && typeof leader === "object"
    ? (leader as { result?: unknown }).result
    : undefined;
  const resultObject = result && typeof result === "object"
    ? result as { status?: unknown; payload?: unknown }
    : undefined;
  const payload = resultObject?.payload && typeof resultObject.payload === "object"
    ? resultObject.payload as { readable?: unknown }
    : undefined;
  const readable = payload?.readable;
  const pattern = allowZero ? /^(0|[1-9][0-9]*)$/ : /^[1-9][0-9]*$/;
  if (resultObject?.status !== "return" || typeof readable !== "string" || !pattern.test(readable)) {
    throw new Error(`The finalized transaction did not return a valid ${label}.`);
  }
  const id = Number(readable);
  if (!Number.isSafeInteger(id)) {
    throw new Error(`The finalized transaction returned an unsafe ${label}.`);
  }
  return id;
}

export function extractReturnedListingId(receipt: unknown): number {
  return extractReturnedInteger(receipt, false, "listing ID");
}

export function extractReturnedRevisionIndex(receipt: unknown): number {
  return extractReturnedInteger(receipt, true, "assessment revision");
}

export function normalizeFinalizedReceipt(receipt: unknown): {
  consensusSucceeded: boolean | null;
  executionSucceeded: boolean | null;
} {
  if (!receipt || typeof receipt !== "object") {
    return { consensusSucceeded: null, executionSucceeded: null };
  }
  const value = receipt as {
    resultName?: unknown;
    result_name?: unknown;
    consensus_data?: { leader_receipt?: unknown };
  };
  const knownConsensus = Object.values(ConsensusResult) as string[];
  const presentConsensusAliases = [value.resultName, value.result_name]
    .filter((item) => item !== undefined && item !== null);
  const consensusAliasesValid = presentConsensusAliases.every(
    (item) => typeof item === "string" && knownConsensus.includes(item),
  );
  const consensusNames = consensusAliasesValid
    ? [...new Set(presentConsensusAliases as string[])]
    : [];
  const consensus = consensusNames.length === 1
    ? consensusNames[0]
    : null;
  const consensusSucceeded = consensus === ConsensusResult.MAJORITY_AGREE
    ? true
    : consensus !== null && knownConsensus.includes(consensus)
      ? false
      : null;

  const rawReceipts = value.consensus_data?.leader_receipt;
  const receipts = Array.isArray(rawReceipts) ? rawReceipts : rawReceipts ? [rawReceipts] : [];
  const leader = receipts.filter((item) => item && typeof item === "object"
    && (item as { mode?: unknown }).mode === "leader").at(-1) as {
      execution_result?: unknown;
      result?: { status?: unknown };
    } | undefined;
  const execution = leader?.execution_result;
  const returnStatus = leader?.result?.status;
  const executionSucceeded = execution === "SUCCESS" && returnStatus === "return"
    ? true
    : (execution === "SUCCESS" || execution === "ERROR")
      && ["return", "rollback", "contract_error", "error"].includes(String(returnStatus))
      ? false
      : null;
  return { consensusSucceeded, executionSucceeded };
}

async function verifyPendingReadback(
  pending: PendingTransaction,
  receipt: unknown,
): Promise<{ listingId: number; changed: boolean }> {
  if (pending.functionName === "reassess") {
    const listingId = pending.expected.listingId;
    if (!listingId) throw new Error("The reassessment journal has no listing ID.");
    const after = await getAssessmentCount(listingId);
    const changed = didAppendAssessment(pending.expected.before, after);
    const returnedRevision = extractReturnedRevisionIndex(receipt);
    if (after < 1 || returnedRevision !== after - 1) {
      throw new Error("Finalized reassessment returned a revision that does not match state.");
    }
    await getListingBundle(listingId);
    return { listingId, changed };
  }

  const {
    before,
    listingUrl,
    nopId,
    sellerName,
    productName,
    skuVariant,
    organicClaim,
  } = pending.expected;
  if (!listingUrl || !nopId || !sellerName || !productName || !organicClaim || skuVariant === undefined) {
    throw new Error("The registration journal has incomplete readback intent.");
  }
  const listingId = extractReturnedListingId(receipt);
  const after = await getTotalListings();
  if (listingId <= before || after < listingId) {
    throw new Error("Finalized registration has no matching aggregate readback.");
  }
  const record = (await getListingBundle(listingId)).listing;
  const exact = listingMatchesRegistrationIntent(pending.expected, record);
  if (!exact) throw new Error("Finalized registration returned a listing with different frozen claim data.");
  return { listingId, changed: true };
}

async function waitForSuccessfulFinality(hash: `0x${string}`, onPhase?: (phase: WritePhase) => void): Promise<unknown> {
  onPhase?.("consensus");
  const deadline = Date.now() + 30 * 60_000;
  while (true) {
    const receipt = await readClient.getTransaction({ hash: hash as Hash });
    const runtimeReceipt = receipt as typeof receipt & { status_name?: unknown };
    const statuses = [...new Set([runtimeReceipt.statusName, runtimeReceipt.status_name, runtimeReceipt.status]
      .filter((item): item is string => typeof item === "string"))];
    const status = statuses.length === 1 ? statuses[0] : "";
    if (!status) throw new Error("Transaction returned an unknown status; its journal was retained.");
    if (isFinalizedOrThrowTerminal(status)) {
      const normalized = normalizeFinalizedReceipt(receipt);
      guardReceiptBeforeReadback({
        finalized: true,
        ...normalized,
      });
      onPhase?.("finalized");
      return receipt;
    }
    if (Date.now() >= deadline) {
      throw new Error(`Timed out waiting for transaction ${hash}; its journal was retained.`);
    }
    await new Promise((resolve) => window.setTimeout(resolve, Math.min(10_000, deadline - Date.now())));
  }
}

type ReconciledWrite = { pending: PendingTransaction; result: TransactionResult };

async function reconcilePendingWrite(
  account: `0x${string}`,
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<ReconciledWrite | null> {
  const existing = loadPendingTransaction();
  if (!existing) return null;
  if (existing.chainId !== STUDIONET.id
    || existing.contractAddress.toLowerCase() !== requireAddress().toLowerCase()
    || existing.account.toLowerCase() !== account.toLowerCase()) {
    throw new Error("The saved transaction belongs to a different chain, contract, or wallet; no write was sent.");
  }
  onSubmitted?.(existing.hash);
  onPhase?.("reconciling");
  const receipt = await waitForSuccessfulFinality(existing.hash, onPhase);
  onPhase?.("readback");
  const completed = await completePendingReadback((pending) => verifyPendingReadback(pending, receipt));
  if (!completed) throw new Error("The recorded transaction journal disappeared before readback.");
  return { pending: completed.pending, result: { hash: completed.pending.hash, ...completed.result } };
}

function requireAddress(): Address {
  if (!CONTRACT_ADDRESS) {
    throw new Error("OrganicScope has not been deployed to Studionet yet.");
  }
  return CONTRACT_ADDRESS;
}

function parseJson(value: unknown, label: string): unknown {
  if (typeof value !== "string") {
    throw new Error(`${label} returned an unexpected response.`);
  }
  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new Error(`${label} returned invalid JSON.`);
  }
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} returned an invalid object.`);
  }
  return value as Record<string, unknown>;
}

function requireExactKeys(value: Record<string, unknown>, expected: readonly string[], label: string): void {
  const actual = Object.keys(value).sort();
  const required = [...expected].sort();
  if (actual.length !== required.length || actual.some((key, index) => key !== required[index])) {
    throw new Error(`${label} returned an unexpected schema.`);
  }
}

function boundedString(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== "string") {
    throw new Error(`${label} returned an invalid string.`);
  }
  const length = Array.from(value).length;
  if (length < min || length > max) {
    throw new Error(`${label} returned an invalid string.`);
  }
  return value;
}

function exactInteger(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} returned an invalid integer.`);
  }
  return value;
}

function validDateOrEmpty(value: unknown, label: string): string {
  const text = boundedString(value, label, 0, 10);
  if (!text) return text;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new Error(`${label} returned an invalid date.`);
  const [, year, month, day] = match;
  const numericYear = Number(year);
  const numericMonth = Number(month);
  const numericDay = Number(day);
  const leap = numericYear % 4 === 0 && (numericYear % 100 !== 0 || numericYear % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (numericYear < 1 || numericMonth < 1 || numericMonth > 12
    || numericDay < 1 || numericDay > monthDays[numericMonth - 1]) {
    throw new Error(`${label} returned an invalid date.`);
  }
  return text;
}

function fingerprintString(value: unknown, label: string): string {
  const text = boundedString(value, label, 64, 64);
  if (!/^[0-9a-f]{64}$/.test(text)) throw new Error(`${label} returned an invalid fingerprint.`);
  return text;
}

async function sha256(value: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("SHA-256 validation is unavailable.");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fingerprint(fields: Record<string, string>): Promise<string> {
  const sorted = Object.fromEntries(Object.entries(fields).sort(([left], [right]) => (
    left < right ? -1 : left > right ? 1 : 0
  )));
  return sha256(JSON.stringify(sorted));
}

const LISTING_KEYS = [
  "listing_url", "nop_id", "seller_name", "product_name", "sku_variant",
  "organic_claim", "claim_fingerprint",
] as const;

const ASSESSMENT_KEYS = [
  "listing_id", "revision_index", "outcome", "listing_url", "nop_id",
  "claim_fingerprint", "operation_status", "operation_status_effective_date",
  "scope_name", "scope_status", "scope_effective_date", "official_revision",
  "identity_match", "product_mapping", "publisher_binding", "history_relation",
  "explanation", "evidence_complete", "assessed_at", "expires_at",
  "decision_fingerprint", "consensus_fingerprint",
] as const;

const ASSESSMENT_VALIDITY_SECONDS = 604800;

export async function validateListingRecord(value: unknown): Promise<ListingRecord> {
  const record = asObject(value, "Listing");
  requireExactKeys(record, LISTING_KEYS, "Listing");
  const listing: ListingRecord = {
    listing_url: boundedString(record.listing_url, "Listing URL", 12, 512),
    nop_id: boundedString(record.nop_id, "NOP ID", 10, 10),
    seller_name: boundedString(record.seller_name, "Seller name", 2, 160),
    product_name: boundedString(record.product_name, "Product name", 2, 240),
    sku_variant: boundedString(record.sku_variant, "SKU or variant", 0, 120),
    organic_claim: boundedString(record.organic_claim, "Organic claim", 3, 600),
    claim_fingerprint: fingerprintString(record.claim_fingerprint, "Claim fingerprint"),
  };
  if (!/^https:\/\//.test(listing.listing_url) || !/^[0-9]{10}$/.test(listing.nop_id)) {
    throw new Error("Listing returned invalid frozen identity data.");
  }
  const expected = await fingerprint({
    listing_url: listing.listing_url,
    organic_claim: listing.organic_claim,
    product_name: listing.product_name,
    seller_name: listing.seller_name,
    sku_variant: listing.sku_variant,
  });
  if (listing.claim_fingerprint !== expected) {
    throw new Error("Listing returned a claim fingerprint that does not match its frozen fields.");
  }
  return listing;
}

function deriveOutcome(assessment: Omit<Assessment, "outcome" | "listing_id" | "revision_index" | "history_relation" | "explanation" | "decision_fingerprint" | "consensus_fingerprint">): Outcome {
  if (assessment.operation_status && assessment.operation_status !== "CERTIFIED") return "STATUS_INVALID";
  if (assessment.scope_status && assessment.scope_status !== "CERTIFIED") return "STATUS_INVALID";
  if (assessment.publisher_binding === "AMBIGUOUS") return "PRODUCT_MAPPING_AMBIGUOUS";
  if (!assessment.evidence_complete) return "UNRESOLVED";
  if (assessment.publisher_binding === "MISMATCH") return "OPERATION_IDENTITY_MISMATCH";
  if (assessment.identity_match === "MISMATCH") return "OPERATION_IDENTITY_MISMATCH";
  if (assessment.identity_match === "AMBIGUOUS") return "PRODUCT_MAPPING_AMBIGUOUS";
  if (assessment.product_mapping === "MISMATCH") return "SCOPE_OR_PRODUCT_MISMATCH";
  if (assessment.product_mapping === "AMBIGUOUS") return "PRODUCT_MAPPING_AMBIGUOUS";
  if (assessment.identity_match === "MATCH" && assessment.product_mapping === "MATCH"
    && ["CLAIMED_SELLER", "CERTIFIED_OPERATION"].includes(assessment.publisher_binding)) {
    return "SUPPORTED_BY_RECORD";
  }
  return "UNRESOLVED";
}

export async function validateAssessmentRecord(
  value: unknown,
  expectedListingId: number,
  expectedRevision: number,
): Promise<Assessment> {
  const record = asObject(value, "Assessment");
  requireExactKeys(record, ASSESSMENT_KEYS, "Assessment");
  const outcome = boundedString(record.outcome, "Assessment outcome", 1, 64);
  if (!OUTCOMES.includes(outcome as Outcome)) throw new Error("Assessment returned an unsupported outcome.");
  const identityMatch = boundedString(record.identity_match, "Identity relation", 0, 16);
  const productMapping = boundedString(record.product_mapping, "Product mapping", 0, 16);
  const publisherBinding = boundedString(record.publisher_binding, "Publisher binding", 0, 24);
  if (!["", "MATCH", "MISMATCH", "AMBIGUOUS"].includes(identityMatch)
    || !["", "MATCH", "MISMATCH", "AMBIGUOUS"].includes(productMapping)
    || !["", "CLAIMED_SELLER", "CERTIFIED_OPERATION", "MISMATCH", "AMBIGUOUS"].includes(publisherBinding)) {
    throw new Error("Assessment returned an invalid semantic relation.");
  }
  const historyRelation = boundedString(record.history_relation, "History relation", 1, 32);
  if (!["INITIAL", "UNCHANGED", "MATERIAL_CHANGE", "AMBIGUOUS"].includes(historyRelation)) {
    throw new Error("Assessment returned an invalid history relation.");
  }
  if (typeof record.evidence_complete !== "boolean") {
    throw new Error("Assessment returned an invalid completeness flag.");
  }
  const assessment: Assessment = {
    listing_id: exactInteger(record.listing_id, "Assessment listing ID"),
    revision_index: exactInteger(record.revision_index, "Assessment revision"),
    outcome: outcome as Outcome,
    listing_url: boundedString(record.listing_url, "Assessment listing URL", 12, 512),
    nop_id: boundedString(record.nop_id, "Assessment NOP ID", 10, 10),
    claim_fingerprint: fingerprintString(record.claim_fingerprint, "Assessment claim fingerprint"),
    operation_status: boundedString(record.operation_status, "Operation status", 0, 80),
    operation_status_effective_date: validDateOrEmpty(record.operation_status_effective_date, "Operation status date"),
    scope_name: boundedString(record.scope_name, "Scope name", 0, 120),
    scope_status: boundedString(record.scope_status, "Scope status", 0, 80),
    scope_effective_date: validDateOrEmpty(record.scope_effective_date, "Scope status date"),
    official_revision: validDateOrEmpty(record.official_revision, "Official revision"),
    identity_match: identityMatch as Assessment["identity_match"],
    product_mapping: productMapping as Assessment["product_mapping"],
    publisher_binding: publisherBinding as Assessment["publisher_binding"],
    history_relation: historyRelation as Assessment["history_relation"],
    explanation: boundedString(record.explanation, "Assessment explanation", 0, 1200),
    evidence_complete: record.evidence_complete,
    assessed_at: exactInteger(record.assessed_at, "Assessment timestamp"),
    expires_at: exactInteger(record.expires_at, "Assessment expiry"),
    decision_fingerprint: fingerprintString(record.decision_fingerprint, "Decision fingerprint"),
    consensus_fingerprint: fingerprintString(record.consensus_fingerprint, "Consensus fingerprint"),
  };
  if (assessment.listing_id !== expectedListingId || assessment.revision_index !== expectedRevision) {
    throw new Error("Assessment returned a cross-linked listing or revision.");
  }
  if (!/^https:\/\//.test(assessment.listing_url) || !/^[0-9]{10}$/.test(assessment.nop_id)
    || assessment.operation_status !== assessment.operation_status.toUpperCase()
    || assessment.scope_name !== assessment.scope_name.toUpperCase()
    || assessment.scope_status !== assessment.scope_status.toUpperCase()) {
    throw new Error("Assessment returned noncanonical consequence fields.");
  }
  if ((expectedRevision === 0 && assessment.history_relation !== "INITIAL")
    || (expectedRevision > 0
      && !["UNCHANGED", "MATERIAL_CHANGE", "AMBIGUOUS"].includes(assessment.history_relation))
    || (assessment.history_relation === "AMBIGUOUS" && assessment.evidence_complete)
    || (["UNCHANGED", "MATERIAL_CHANGE"].includes(assessment.history_relation)
      && !assessment.evidence_complete)) {
    throw new Error("Assessment returned an invalid stored history relation.");
  }
  const required = [
    assessment.operation_status,
    assessment.operation_status_effective_date,
    assessment.scope_name,
    assessment.scope_status,
    assessment.scope_effective_date,
    assessment.official_revision,
    assessment.identity_match,
    assessment.product_mapping,
    assessment.publisher_binding,
  ];
  if (assessment.evidence_complete && (
    required.some((item) => !item) || assessment.publisher_binding === "AMBIGUOUS"
  )) {
    throw new Error("Assessment completeness conflicts with missing evidence.");
  }
  if (assessment.outcome !== deriveOutcome(assessment)) {
    throw new Error("Assessment outcome conflicts with its consequence fields.");
  }
  const expectedExpiry = assessment.assessed_at + (
    assessment.evidence_complete ? ASSESSMENT_VALIDITY_SECONDS : 0
  );
  if (assessment.assessed_at < 1 || assessment.expires_at !== expectedExpiry) {
    throw new Error("Assessment returned an invalid timestamp or expiry.");
  }
  const expectedDecision = await fingerprint({
    claim_fingerprint: assessment.claim_fingerprint,
    evidence_complete: assessment.evidence_complete ? "True" : "False",
    identity_match: assessment.identity_match,
    nop_id: assessment.nop_id,
    official_revision: assessment.official_revision,
    operation_status: assessment.operation_status,
    operation_status_effective_date: assessment.operation_status_effective_date,
    product_mapping: assessment.product_mapping,
    publisher_binding: assessment.publisher_binding,
    scope_effective_date: assessment.scope_effective_date,
    scope_name: assessment.scope_name,
    scope_status: assessment.scope_status,
  });
  const expectedConsensus = await fingerprint({
    decision_fingerprint: expectedDecision,
    history_relation: assessment.history_relation,
  });
  if (assessment.decision_fingerprint !== expectedDecision
    || assessment.consensus_fingerprint !== expectedConsensus) {
    throw new Error("Assessment returned an invalid decision or consensus fingerprint.");
  }
  return assessment;
}

export function validateListingBundleRecords(
  id: number,
  listing: ListingRecord,
  history: Assessment[],
  eligible: unknown,
): ListingBundle {
  if (typeof eligible !== "boolean" || history.length < 1) {
    throw new Error("Listing bundle returned invalid eligibility or empty history.");
  }
  history.forEach((assessment, revision) => {
    if (assessment.listing_id !== id || assessment.revision_index !== revision
      || assessment.listing_url !== listing.listing_url
      || assessment.nop_id !== listing.nop_id
      || assessment.claim_fingerprint !== listing.claim_fingerprint) {
      throw new Error("Listing bundle contains a cross-linked assessment.");
    }
    if (revision === 0 && assessment.history_relation !== "INITIAL") {
      throw new Error("Listing bundle has an invalid initial history relation.");
    }
    if (revision > 0) {
      const previous = history[revision - 1];
      const sameDecision = assessment.decision_fingerprint === previous.decision_fingerprint;
      if (assessment.history_relation === "INITIAL"
        || (assessment.history_relation === "UNCHANGED" && (!assessment.evidence_complete || !sameDecision))
        || (assessment.history_relation === "AMBIGUOUS" && assessment.evidence_complete)
        || (assessment.history_relation === "MATERIAL_CHANGE" && (!assessment.evidence_complete || sameDecision))
        || assessment.assessed_at < previous.assessed_at) {
        throw new Error("Listing bundle has an invalid appended history relation.");
      }
    }
  });
  const current = history[history.length - 1];
  if (eligible && (current.outcome !== "SUPPORTED_BY_RECORD"
    || !current.evidence_complete
    || !["CLAIMED_SELLER", "CERTIFIED_OPERATION"].includes(current.publisher_binding))) {
    throw new Error("Marketplace eligibility conflicts with the current assessment.");
  }
  return { id, listing, current, history, eligible };
}

function asNumber(value: unknown, label: string): number {
  const number = typeof value === "bigint" ? Number(value) : Number(value);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new Error(`${label} returned an invalid integer.`);
  }
  return number;
}

async function read(functionName: string, args: (string | bigint)[] = []) {
  return readClient.readContract({
    address: requireAddress(),
    functionName,
    args,
  });
}

export async function getTotalListings(): Promise<number> {
  return asNumber(await read("get_total_listings"), "Listing total");
}

export async function getListing(id: number): Promise<ListingRecord> {
  return validateListingRecord(
    parseJson(await read("get_listing", [BigInt(id)]), "Listing"),
  );
}

export async function getAssessmentCount(id: number): Promise<number> {
  return asNumber(
    await read("get_assessment_count", [BigInt(id)]),
    "Assessment count",
  );
}

export async function getAssessment(
  id: number,
  revision: number,
): Promise<Assessment> {
  return validateAssessmentRecord(
    parseJson(
      await read("get_assessment", [BigInt(id), BigInt(revision)]),
      "Assessment",
    ),
    id,
    revision,
  );
}

export async function getListingBundle(id: number): Promise<ListingBundle> {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid listing ID.");
  const [listing, count, eligible] = await Promise.all([
    getListing(id),
    getAssessmentCount(id),
    read("get_marketplace_eligibility", [BigInt(id)]),
  ]);
  const history = await Promise.all(
    Array.from({ length: count }, (_, revision) => getAssessment(id, revision)),
  );
  return validateListingBundleRecords(id, listing, history, eligible);
}

export async function ensureStudionet(provider: Eip1193Provider): Promise<void> {
  const current = await provider.request({ method: "eth_chainId" });
  if (typeof current === "string" && current.toLowerCase() === STUDIONET.hexId) return;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: STUDIONET.hexId }],
    });
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code !== 4902) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: STUDIONET.hexId,
        chainName: STUDIONET.name,
        nativeCurrency: studionet.nativeCurrency,
        rpcUrls: [STUDIONET.rpcUrl],
        blockExplorerUrls: [STUDIONET.explorerUrl],
      }],
    });
  }
}

async function finalizedWrite(
  provider: Eip1193Provider,
  account: `0x${string}`,
  functionName: PendingTransaction["functionName"],
  args: (string | bigint)[],
  expected: PendingTransaction["expected"],
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<{ hash: `0x${string}`; receipt: unknown }> {
  await ensureStudionet(provider);
  onPhase?.("signing");
  const writeClient = createClient({
    chain: studionet,
    account,
    provider,
  });
  const hash = await writeClient.writeContract({
    address: requireAddress(),
    functionName,
    args,
    value: 0n,
  }) as Hash;
  savePendingTransaction({
    hash: hash as `0x${string}`,
    functionName,
    account,
    contractAddress: requireAddress(),
    chainId: STUDIONET.id,
    startedAt: new Date().toISOString(),
    expected,
  });
  onSubmitted?.(hash as `0x${string}`);
  onPhase?.("pending");
  const receipt = await waitForSuccessfulFinality(hash as `0x${string}`, onPhase);
  return { hash: hash as `0x${string}`, receipt };
}

export async function registerAndAssess(
  provider: Eip1193Provider,
  account: `0x${string}`,
  listingUrl: string,
  nopId: string,
  sellerName: string,
  productName: string,
  skuVariant: string,
  organicClaim: string,
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<TransactionResult> {
  const canonicalUrl = listingUrl.trim();
  const canonicalNopId = nopId.trim();
  const canonical = validateFrozenClaimFields(
    sellerName,
    productName,
    skuVariant,
    organicClaim,
  );
  const canonicalSeller = canonical.sellerName;
  const canonicalProduct = canonical.productName;
  const canonicalSku = canonical.skuVariant;
  const canonicalClaim = canonical.organicClaim;
  const reconciled = await reconcilePendingWrite(account, onPhase, onSubmitted);
  if (reconciled) {
    if (pendingMatchesRequest(reconciled.pending, {
      functionName: "register_and_assess",
      listingUrl: canonicalUrl,
      nopId: canonicalNopId,
      sellerName: canonicalSeller,
      productName: canonicalProduct,
      skuVariant: canonicalSku,
      organicClaim: canonicalClaim,
    })) {
      return reconciled.result;
    }
    throw new Error(`Recovered a different transaction ${reconciled.pending.hash}; no new write was sent. Retry this request.`);
  }
  const before = await getTotalListings();
  const { hash, receipt } = await finalizedWrite(
    provider,
    account,
    "register_and_assess",
    [canonicalUrl, canonicalNopId, canonicalSeller, canonicalProduct, canonicalSku, canonicalClaim],
    {
      before,
      listingUrl: canonicalUrl,
      nopId: canonicalNopId,
      sellerName: canonicalSeller,
      productName: canonicalProduct,
      skuVariant: canonicalSku,
      organicClaim: canonicalClaim,
    },
    onPhase,
    onSubmitted,
  );
  onPhase?.("readback");
  const completed = await completePendingReadback((pending) => verifyPendingReadback(pending, receipt));
  if (!completed) throw new Error("Transaction journal disappeared before registration readback.");
  return { hash, ...completed.result };
}

export async function reassessListing(
  provider: Eip1193Provider,
  account: `0x${string}`,
  listingId: number,
  onPhase?: (phase: WritePhase) => void,
  onSubmitted?: (hash: `0x${string}`) => void,
): Promise<TransactionResult> {
  const reconciled = await reconcilePendingWrite(account, onPhase, onSubmitted);
  if (reconciled) {
    if (pendingMatchesRequest(reconciled.pending, { functionName: "reassess", listingId })) {
      return reconciled.result;
    }
    throw new Error(`Recovered a different transaction ${reconciled.pending.hash}; no new write was sent. Retry this request.`);
  }
  const before = await getAssessmentCount(listingId);
  const { hash, receipt } = await finalizedWrite(
    provider,
    account,
    "reassess",
    [BigInt(listingId)],
    { before, listingId },
    onPhase,
    onSubmitted,
  );
  onPhase?.("readback");
  const completed = await completePendingReadback((pending) => verifyPendingReadback(pending, receipt));
  if (!completed) throw new Error("Transaction journal disappeared before reassessment readback.");
  return { hash, ...completed.result };
}
