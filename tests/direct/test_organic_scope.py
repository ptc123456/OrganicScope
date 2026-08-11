import hashlib
import json
from datetime import datetime, timezone

import pytest


LISTING_URL = "https://wildlyorganic.com/products/popcorn-oil-butter-alternative"
NOP_ID = "9092131601"
SELLER_NAME = "Wildly Organic"
PRODUCT_NAME = "Butter Alternative"
SKU_VARIANT = "BALT14"
ORGANIC_CLAIM = "USDA Certified Organic"


def extracted(**overrides):
    result = {
        "nop_id": NOP_ID,
        "operation_status": "Certified",
        "operation_status_effective_date": "2022-02-14",
        "scope_name": "Handling",
        "scope_status": "Certified",
        "scope_effective_date": "2022-07-15",
        "official_revision": "2026-06-09",
        "identity_match": "MATCH",
        "product_mapping": "MATCH",
        "publisher_binding": "CLAIMED_SELLER",
        "explanation": "The frozen claim is supported by the two public sources.",
        "evidence_complete": True,
    }
    result.update(overrides)
    return result


def register_mocks(vm, payload):
    vm.mock_web(
        r"wildlyorganic\.com/products/popcorn-oil-butter-alternative",
        {"method": "GET", "status": 200, "body": "Butter Alternative listing"},
    )
    vm.mock_web(
        r"organic\.ams\.usda\.gov/Integrity/CP/OPP\?nopid=9092131601",
        {"method": "GET", "status": 200, "body": "Official operation record"},
    )
    vm.mock_llm(r"Assess only whether the frozen caller-declared", json.dumps(payload))


def register(contract, **overrides):
    values = {
        "listing_url": LISTING_URL,
        "nop_id": NOP_ID,
        "seller_name": SELLER_NAME,
        "product_name": PRODUCT_NAME,
        "sku_variant": SKU_VARIANT,
        "organic_claim": ORGANIC_CLAIM,
    }
    values.update(overrides)
    return contract.register_and_assess(
        values["listing_url"],
        values["nop_id"],
        values["seller_name"],
        values["product_name"],
        values["sku_variant"],
        values["organic_claim"],
    )


def deploy(direct_vm, direct_deploy, payload=None):
    direct_vm.strict_mocks = True
    direct_vm.check_pickling = True
    register_mocks(direct_vm, payload or extracted())
    return direct_deploy("contracts/organic_scope.py")


def test_supported_registration_and_reads(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)

    listing_id = register(contract)

    assert listing_id == 1
    assert contract.get_total_listings() == 1
    assert contract.get_assessment_count(1) == 1
    listing = json.loads(contract.get_listing(1))
    assessment = json.loads(contract.get_current_assessment(1))
    assert listing["seller_name"] == SELLER_NAME
    assert listing["product_name"] == PRODUCT_NAME
    assert listing["sku_variant"] == SKU_VARIANT
    assert listing["organic_claim"] == ORGANIC_CLAIM
    assert listing["claim_fingerprint"] == assessment["claim_fingerprint"]
    assert assessment["outcome"] == "SUPPORTED_BY_RECORD"
    assert assessment["publisher_binding"] == "ACCEPTED_SELLER_OR_OPERATION"
    assert assessment["history_relation"] == "INITIAL"
    assert assessment["assessed_at"] > 0
    assert assessment["expires_at"] - assessment["assessed_at"] == 604800
    assert assessment["decision_fingerprint"]
    assert assessment["consensus_fingerprint"]
    assert contract.get_marketplace_eligibility(1) is True


@pytest.mark.parametrize(
    ("overrides", "expected"),
    [
        ({"operation_status": "Suspended"}, "STATUS_INVALID"),
        ({"scope_status": "Surrendered"}, "STATUS_INVALID"),
        ({"identity_match": "MISMATCH"}, "OPERATION_IDENTITY_MISMATCH"),
        ({"publisher_binding": "MISMATCH"}, "OPERATION_IDENTITY_MISMATCH"),
        ({"publisher_binding": "AMBIGUOUS"}, "PRODUCT_MAPPING_AMBIGUOUS"),
        ({"publisher_binding": "", "evidence_complete": True}, "UNRESOLVED"),
        ({"product_mapping": "MISMATCH"}, "SCOPE_OR_PRODUCT_MISMATCH"),
        ({"product_mapping": "AMBIGUOUS"}, "PRODUCT_MAPPING_AMBIGUOUS"),
        ({"official_revision": "", "evidence_complete": False}, "UNRESOLVED"),
    ],
)
def test_fail_closed_outcomes(direct_vm, direct_deploy, overrides, expected):
    contract = deploy(direct_vm, direct_deploy, extracted(**overrides))

    register(contract)
    assessment = json.loads(contract.get_current_assessment(1))

    assert assessment["outcome"] == expected
    assert contract.get_marketplace_eligibility(1) is False


@pytest.mark.parametrize(
    ("url", "nop_id"),
    [
        ("http://example.com/product", NOP_ID),
        ("https://localhost/product", NOP_ID),
        ("https://127.0.0.1/product", NOP_ID),
        ("https://127.1/product", NOP_ID),
        ("https://0x7f.0.0.1/product", NOP_ID),
        ("https://0x7f.1/product", NOP_ID),
        ("https://１２７.０.０.１/product", NOP_ID),
        ("https://０ｘ７ｆ.０.０.１/product", NOP_ID),
        ("https://169.254.10.4/product", NOP_ID),
        ("https://172.16.0.10/product", NOP_ID),
        ("https://[::1]/product", NOP_ID),
        ("https://[fe80::1]/product", NOP_ID),
        ("https://service.local/product", NOP_ID),
        ("https://example.com:0/product", NOP_ID),
        ("https://example.com:70000/product", NOP_ID),
        ("https://[2001:4860:4860::8888]:70000/product", NOP_ID),
        ("https://bad_host.example/product", NOP_ID),
        ("https://example.com/product#claim", NOP_ID),
        ("https://user@example.com/product", NOP_ID),
        ("https://example.com/product", "123"),
        ("https://example.com/product", "９０９２１３１６０１"),
    ],
)
def test_rejects_invalid_url_or_nop_id(direct_vm, direct_deploy, url, nop_id):
    contract = direct_deploy("contracts/organic_scope.py")
    with direct_vm.expect_revert():
        register(contract, listing_url=url, nop_id=nop_id)
    assert contract.get_total_listings() == 0


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("seller_name", ""),
        ("seller_name", "x" * 161),
        ("product_name", ""),
        ("product_name", "x" * 241),
        ("sku_variant", "x" * 121),
        ("organic_claim", ""),
        ("organic_claim", "x" * 601),
    ],
)
def test_rejects_invalid_frozen_claim_fields(
    direct_vm, direct_deploy, field, value
):
    contract = direct_deploy("contracts/organic_scope.py")
    with direct_vm.expect_revert():
        register(contract, **{field: value})
    assert contract.get_total_listings() == 0


@pytest.mark.parametrize(
    ("field", "limit"),
    [
        ("seller_name", 160),
        ("product_name", 240),
        ("sku_variant", 120),
        ("organic_claim", 600),
    ],
)
def test_accepts_non_bmp_frozen_field_at_exact_code_point_limit(
    direct_vm, direct_deploy, field, limit
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract, **{field: "😀" * limit})
    listing = json.loads(contract.get_listing(1))

    assert len(listing[field]) == limit


@pytest.mark.parametrize(
    ("field", "limit"),
    [
        ("seller_name", 160),
        ("product_name", 240),
        ("sku_variant", 120),
        ("organic_claim", 600),
    ],
)
def test_rejects_non_bmp_frozen_field_above_code_point_limit(
    direct_vm, direct_deploy, field, limit
):
    contract = direct_deploy("contracts/organic_scope.py")
    with direct_vm.expect_revert():
        register(contract, **{field: "😀" * (limit + 1)})
    assert contract.get_total_listings() == 0


def test_claim_fingerprint_binds_normalized_input_and_punctuation(
    direct_vm, direct_deploy
):
    contract = deploy(direct_vm, direct_deploy)
    register(
        contract,
        seller_name="  Wildly   Organic  ",
        product_name="Butter\nAlternative",
        organic_claim="USDA  Certified Organic",
    )

    listing = json.loads(contract.get_listing(1))
    expected_facts = {
        "listing_url": LISTING_URL,
        "seller_name": SELLER_NAME,
        "product_name": PRODUCT_NAME,
        "sku_variant": SKU_VARIANT,
        "organic_claim": ORGANIC_CLAIM,
    }
    expected = hashlib.sha256(
        json.dumps(expected_facts, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()
    assert listing["claim_fingerprint"] == expected


def test_claim_fingerprint_preserves_material_punctuation(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    register(contract, organic_claim="100% organic")
    first = json.loads(contract.get_listing(1))["claim_fingerprint"]
    register(contract, organic_claim="100 organic")
    second = json.loads(contract.get_listing(2))["claim_fingerprint"]

    assert first != second


def test_claim_fingerprint_uses_utf8_for_non_ascii_claim_fields(
    direct_vm, direct_deploy
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract, seller_name="Café Organic")
    listing = json.loads(contract.get_listing(1))
    expected_facts = {
        "listing_url": LISTING_URL,
        "seller_name": "Café Organic",
        "product_name": PRODUCT_NAME,
        "sku_variant": SKU_VARIANT,
        "organic_claim": ORGANIC_CLAIM,
    }
    expected = hashlib.sha256(
        json.dumps(
            expected_facts,
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
        ).encode()
    ).hexdigest()

    assert listing["claim_fingerprint"] == expected


def test_unchanged_reassessment_appends_fresh_expiry(direct_vm, direct_deploy):
    direct_vm.warp("2026-08-11T00:00:00Z")
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    first = json.loads(contract.get_current_assessment(1))
    direct_vm.warp("2026-08-12T00:00:00Z")
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted())

    revision = contract.reassess(1)
    second = json.loads(contract.get_current_assessment(1))

    assert revision == 1
    assert contract.get_assessment_count(1) == 2
    assert second["history_relation"] == "UNCHANGED"
    assert second["decision_fingerprint"] == first["decision_fingerprint"]
    assert second["assessed_at"] > first["assessed_at"]
    assert second["expires_at"] > first["expires_at"]


def test_explanation_only_reassessment_appends_unchanged_revision(
    direct_vm, direct_deploy
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(explanation="Different supporting prose."))

    revision = contract.reassess(1)

    assert revision == 1
    assert contract.get_assessment_count(1) == 2
    assert json.loads(contract.get_current_assessment(1))["history_relation"] == "UNCHANGED"


def test_changed_official_revision_appends(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(official_revision="2026-08-09"))

    revision = contract.reassess(1)

    assessment = json.loads(contract.get_assessment(1, revision))
    assert revision == 1
    assert assessment["official_revision"] == "2026-08-09"
    assert assessment["history_relation"] == "MATERIAL_CHANGE"
    assert contract.get_assessment_count(1) == 2


@pytest.mark.parametrize(
    ("field", "changed_value"),
    [
        ("operation_status", "Suspended"),
        ("operation_status_effective_date", "2026-08-01"),
        ("scope_name", "Crops"),
        ("scope_status", "Surrendered"),
        ("scope_effective_date", "2026-08-01"),
        ("identity_match", "MISMATCH"),
        ("product_mapping", "MISMATCH"),
    ],
)
def test_changed_decision_field_appends(
    direct_vm, direct_deploy, field, changed_value
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(**{field: changed_value}))

    revision = contract.reassess(1)

    assessment = json.loads(contract.get_assessment(1, revision))
    expected = changed_value.upper() if field in {"operation_status", "scope_name", "scope_status"} else changed_value
    assert assessment[field] == expected
    assert assessment["history_relation"] == "MATERIAL_CHANGE"
    assert contract.get_assessment_count(1) == 2


def test_incomplete_reassessment_appends_ambiguous_unresolved(
    direct_vm, direct_deploy
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(official_revision="", evidence_complete=False),
    )

    revision = contract.reassess(1)

    assessment = json.loads(contract.get_assessment(1, revision))
    assert assessment["history_relation"] == "AMBIGUOUS"
    assert assessment["outcome"] == "UNRESOLVED"
    assert contract.get_marketplace_eligibility(1) is False


@pytest.mark.parametrize(
    ("field", "validator_value"),
    [
        ("operation_status", "Suspended"),
        ("operation_status_effective_date", "2026-08-01"),
        ("scope_name", "Crops"),
        ("scope_status", "Surrendered"),
        ("scope_effective_date", "2026-08-01"),
        ("official_revision", "2026-08-09"),
        ("identity_match", "MISMATCH"),
        ("product_mapping", "MISMATCH"),
        ("publisher_binding", "MISMATCH"),
        ("evidence_complete", False),
    ],
)
def test_validator_rejects_conflicting_consequence(
    direct_vm, direct_deploy, field, validator_value
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(**{field: validator_value}))

    assert direct_vm.run_validator() is False


@pytest.mark.parametrize(
    "overrides",
    [
        {"nop_id": NOP_ID + "ATTACK"},
        {"nop_id": "0000000000"},
        {"operation_status": "C" * 81},
        {"operation_status": "\u00df" * 80},
        {"scope_name": "H" * 121},
        {"scope_name": "\u00df" * 120},
        {"operation_status_effective_date": "2022-02-14 2025-01-01"},
        {"evidence_complete": "true"},
    ],
)
def test_malformed_consequence_never_writes(
    direct_vm, direct_deploy, overrides
):
    contract = deploy(direct_vm, direct_deploy, extracted(**overrides))

    with pytest.raises(Exception):
        register(contract)

    assert contract.get_total_listings() == 0


@pytest.mark.parametrize(
    "overrides",
    [
        {"nop_id": NOP_ID + "ATTACK"},
        {"operation_status": "\u00df" * 80},
        {"scope_name": "Handling" + "X" * 120},
        {"scope_name": "\u00df" * 120},
        {"scope_effective_date": "2022-07-15 2026-01-01"},
    ],
)
def test_validator_rejects_malformed_consequence_projection(
    direct_vm, direct_deploy, overrides
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(**overrides))

    assert direct_vm.run_validator() is False


@pytest.mark.parametrize("separator", ["\u0085", "\u001c", "\ufeff"])
def test_frozen_claim_uses_explicit_cross_runtime_whitespace(
    direct_vm, direct_deploy, separator
):
    contract = deploy(direct_vm, direct_deploy)
    register(contract, seller_name=f"Wildly{separator}Organic")
    register(contract)
    first = json.loads(contract.get_listing(1))
    second = json.loads(contract.get_listing(2))

    assert first["seller_name"] == SELLER_NAME
    assert first["claim_fingerprint"] == second["claim_fingerprint"]


def test_frozen_claim_limits_apply_after_whitespace_canonicalization(
    direct_vm, direct_deploy
):
    contract = deploy(direct_vm, direct_deploy)
    padding = " " * 700

    register(
        contract,
        seller_name=SELLER_NAME + padding,
        product_name=PRODUCT_NAME + padding,
        sku_variant=SKU_VARIANT + padding,
        organic_claim=ORGANIC_CLAIM + padding,
    )
    listing = json.loads(contract.get_listing(1))

    assert listing["seller_name"] == SELLER_NAME
    assert listing["product_name"] == PRODUCT_NAME
    assert listing["sku_variant"] == SKU_VARIANT
    assert listing["organic_claim"] == ORGANIC_CLAIM


def test_validator_accepts_nonconsequential_wording(direct_vm, direct_deploy):
    contract = deploy(
        direct_vm,
        direct_deploy,
        extracted(
            operation_name="Wildly Organic, LLC",
            certifier="[WFCFO] Where Food Comes From Organic",
            explanation="Leader wording.",
        ),
    )
    register(contract)
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(
            operation_name="Wildly Organic LLC",
            certifier="Where Food Comes From Organic",
            explanation="Validator wording.",
        ),
    )

    assert direct_vm.run_validator() is True


def test_llm_cannot_replace_frozen_claim_identity(direct_vm, direct_deploy):
    contract = deploy(
        direct_vm,
        direct_deploy,
        extracted(
            seller_name="Attacker",
            product_name="Other product",
            organic_claim="Not organic",
        ),
    )
    register(contract)
    listing = json.loads(contract.get_listing(1))

    assert listing["seller_name"] == SELLER_NAME
    assert listing["product_name"] == PRODUCT_NAME
    assert listing["organic_claim"] == ORGANIC_CLAIM


@pytest.mark.parametrize(
    ("source_date", "expected"),
    [
        ("2024-02-29", "2024-02-29"),
        ("Profile updated 02/29/2024", "2024-02-29"),
    ],
)
def test_valid_calendar_dates_are_canonicalized(
    direct_vm, direct_deploy, source_date, expected
):
    contract = deploy(
        direct_vm,
        direct_deploy,
        extracted(operation_status_effective_date=source_date),
    )
    register(contract)

    assessment = json.loads(contract.get_current_assessment(1))
    assert assessment["operation_status_effective_date"] == expected
    assert assessment["outcome"] == "SUPPORTED_BY_RECORD"


@pytest.mark.parametrize(
    "invalid_date",
    [
        "2022-00-10",
        "2022-13-10",
        "2022-01-00",
        "2022-01-32",
        "2022-04-31",
        "2023-02-29",
        "02/29/2023",
    ],
)
def test_invalid_calendar_dates_fail_closed(
    direct_vm, direct_deploy, invalid_date
):
    contract = deploy(
        direct_vm,
        direct_deploy,
        extracted(operation_status_effective_date=invalid_date),
    )
    register(contract)

    assessment = json.loads(contract.get_current_assessment(1))
    assert assessment["operation_status_effective_date"] == ""
    assert assessment["evidence_complete"] is False
    assert assessment["outcome"] == "UNRESOLVED"


def test_unavailable_sources_write_immediately_expired_unresolved(
    direct_vm, direct_deploy
):
    direct_vm.strict_mocks = True
    direct_vm.warp("2026-08-11T12:00:00Z")
    contract = direct_deploy("contracts/organic_scope.py")

    listing_id = register(contract)
    assessment = json.loads(contract.get_current_assessment(listing_id))

    assert contract.get_total_listings() == 1
    assert assessment["outcome"] == "UNRESOLVED"
    assert assessment["evidence_complete"] is False
    assert assessment["assessed_at"] == assessment["expires_at"]
    assert contract.get_marketplace_eligibility(listing_id) is False


def test_supported_assessment_expires_fail_closed_at_exact_boundary(
    direct_vm, direct_deploy
):
    direct_vm.warp("2026-08-11T00:00:00Z")
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    assessment = json.loads(contract.get_current_assessment(1))
    expected = int(datetime(2026, 8, 11, tzinfo=timezone.utc).timestamp())

    assert assessment["assessed_at"] == expected
    assert assessment["expires_at"] == expected + 604800
    direct_vm.warp("2026-08-17T23:59:59Z")
    assert contract.get_marketplace_eligibility(1) is True
    direct_vm.warp("2026-08-18T00:00:00Z")
    assert contract.get_marketplace_eligibility(1) is False


def test_source_outage_reassessment_appends_expired_revision(
    direct_vm, direct_deploy
):
    direct_vm.warp("2026-08-11T00:00:00Z")
    contract = deploy(direct_vm, direct_deploy)
    register(contract)
    direct_vm.warp("2026-08-12T00:00:00Z")
    direct_vm.clear_mocks()

    revision = contract.reassess(1)
    assessment = json.loads(contract.get_assessment(1, revision))

    assert revision == 1
    assert assessment["history_relation"] == "AMBIGUOUS"
    assert assessment["outcome"] == "UNRESOLVED"
    assert assessment["assessed_at"] == assessment["expires_at"]
    assert contract.get_marketplace_eligibility(1) is False


@pytest.mark.parametrize("binding", ["CLAIMED_SELLER", "CERTIFIED_OPERATION"])
def test_only_claimed_seller_or_certified_operation_publisher_can_be_supported(
    direct_vm, direct_deploy, binding
):
    contract = deploy(
        direct_vm,
        direct_deploy,
        extracted(publisher_binding=binding),
    )
    register(contract)
    assessment = json.loads(contract.get_current_assessment(1))

    assert assessment["publisher_binding"] == "ACCEPTED_SELLER_OR_OPERATION"
    assert assessment["outcome"] == "SUPPORTED_BY_RECORD"
    assert contract.get_marketplace_eligibility(1) is True


def test_accepted_publisher_variants_are_consensus_and_history_equivalent(
    direct_vm, direct_deploy
):
    contract = deploy(
        direct_vm,
        direct_deploy,
        extracted(publisher_binding="CLAIMED_SELLER"),
    )
    register(contract)
    first = json.loads(contract.get_current_assessment(1))
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(publisher_binding="CERTIFIED_OPERATION"),
    )

    assert direct_vm.run_validator() is True
    revision = contract.reassess(1)
    second = json.loads(contract.get_assessment(1, revision))

    assert second["publisher_binding"] == "ACCEPTED_SELLER_OR_OPERATION"
    assert second["history_relation"] == "UNCHANGED"
    assert second["decision_fingerprint"] == first["decision_fingerprint"]
