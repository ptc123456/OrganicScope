import ast
import json

import pytest


LISTING_URL = "https://wildlyorganic.com/products/popcorn-oil-butter-alternative"
NOP_ID = "9092131601"
EXPECTED_EQUIVALENCE_PRINCIPLE = """
OrganicScope equivalence rules:
- outcome, nop_id, operation_status, operation_status_effective_date,
  scope_status, scope_effective_date, official_revision, identity_match,
  product_mapping, history_relation, evidence_complete, decision_fingerprint,
  and consensus_fingerprint must match exactly after normalization. listing_url
  must also be identical.
- Listing title, brand, SKU/variant, organic claim, operation name, scope name,
  and certifier must describe the same identities and must not contradict.
  Differences in case, punctuation, harmless abbreviation, or organization display
  style are acceptable only when they clearly identify the same entity or variant.
- product_basis, certified_product_summary, mapping_basis, and explanation may
  differ in wording or breadth only when they support the same exact decision and
  contain no material factual contradiction.
- listing_fingerprint and usda_evidence_fingerprint are audit digests of each
  extraction. Their mismatch alone is acceptable when it results only from the
  permitted wording, breadth, case, punctuation, abbreviation, or display-style
  differences above; never use a digest mismatch to ignore a material conflict.
Return false for a different operation, certifier, SKU/variant, status, date,
scope, product relationship, historical-change classification, completeness
judgment, or outcome.
"""


def extracted(**overrides):
    result = {
        "nop_id": NOP_ID,
        "listing_title": "Butter Alternative",
        "listing_brand": "Wildly Organic",
        "listing_sku": "BALT14",
        "organic_claim": "USDA Certified Organic",
        "product_basis": "Organic coconut oil and organic red palm oil",
        "operation_name": "Wildly Organic LLC",
        "operation_status": "Certified",
        "operation_status_effective_date": "2022-02-14",
        "scope_name": "Handling",
        "scope_status": "Certified",
        "scope_effective_date": "2022-07-15",
        "certified_product_summary": (
            "Butter Alternative; Coconut Oil; Red Palm Oil"
        ),
        "certifier": "Organic Certifiers, Inc.",
        "official_revision": "2026-06-09",
        "identity_match": "MATCH",
        "product_mapping": "MATCH",
        "history_relation": "INITIAL",
        "mapping_basis": "Butter Alternative and both named oils appear in scope.",
        "explanation": "The frozen listing claim is supported by this record.",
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
    vm.mock_llm(r"Assess only whether the exact listing claim", json.dumps(payload))


def mock_comparative(vm, verdict, expected_changes):
    def hook(_vm, request):
        template = request.get("ExecPromptTemplate")
        if template is None:
            return None
        assert template["template"] == "EqComparative"
        assert template["principle"] == EXPECTED_EQUIVALENCE_PRINCIPLE
        leader = ast.literal_eval(template["leader_answer"])
        validator = ast.literal_eval(template["validator_answer"])
        assert leader != validator
        for field, values in expected_changes.items():
            assert leader[field] == values[0]
            assert validator[field] == values[1]
        return {"ok": verdict}

    vm._gl_call_hook = hook


def comparative_request(principle, leader, validator):
    return {
        "ExecPromptTemplate": {
            "template": "EqComparative",
            "principle": principle,
            "leader_answer": repr(leader),
            "validator_answer": repr(validator),
        }
    }


def test_comparative_hook_rejects_weakened_principle(direct_vm):
    leader = {"product_mapping": "MATCH"}
    validator = {"product_mapping": "MISMATCH"}
    mock_comparative(
        direct_vm,
        False,
        {"product_mapping": ("MATCH", "MISMATCH")},
    )

    weakened = EXPECTED_EQUIVALENCE_PRINCIPLE.replace(
        "SKU/variant, status", "status"
    )
    with pytest.raises(AssertionError):
        direct_vm._gl_call_hook(
            direct_vm,
            comparative_request(weakened, leader, validator),
        )


def test_comparative_hook_rejects_missing_payload_difference(direct_vm):
    payload = {"product_mapping": "MATCH"}
    mock_comparative(
        direct_vm,
        False,
        {"product_mapping": ("MATCH", "MISMATCH")},
    )

    with pytest.raises(AssertionError):
        direct_vm._gl_call_hook(
            direct_vm,
            comparative_request(
                EXPECTED_EQUIVALENCE_PRINCIPLE,
                payload,
                payload,
            ),
        )


def deploy(direct_vm, direct_deploy, payload=None):
    direct_vm.strict_mocks = True
    direct_vm.check_pickling = True
    register_mocks(direct_vm, payload or extracted())
    return direct_deploy("contracts/organic_scope.py")


def test_supported_registration_and_reads(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)

    listing_id = contract.register_and_assess(LISTING_URL, NOP_ID)

    assert listing_id == 1
    assert contract.get_total_listings() == 1
    assert contract.get_assessment_count(1) == 1
    assessment = json.loads(contract.get_current_assessment(1))
    assert assessment["outcome"] == "SUPPORTED_BY_RECORD"
    assert assessment["history_relation"] == "INITIAL"
    assert assessment["decision_fingerprint"]
    assert assessment["listing_fingerprint"]
    assert assessment["usda_evidence_fingerprint"]
    assert contract.get_marketplace_eligibility(1) is True


@pytest.mark.parametrize(
    ("overrides", "expected"),
    [
        ({"operation_status": "Suspended"}, "STATUS_INVALID"),
        ({"identity_match": "MISMATCH"}, "OPERATION_IDENTITY_MISMATCH"),
        ({"product_mapping": "MISMATCH"}, "SCOPE_OR_PRODUCT_MISMATCH"),
        ({"product_mapping": "AMBIGUOUS"}, "PRODUCT_MAPPING_AMBIGUOUS"),
        ({"certifier": "", "evidence_complete": False}, "UNRESOLVED"),
        ({"nop_id": "0000000000"}, "UNRESOLVED"),
    ],
)
def test_fail_closed_outcomes(direct_vm, direct_deploy, overrides, expected):
    contract = deploy(direct_vm, direct_deploy, extracted(**overrides))

    contract.register_and_assess(LISTING_URL, NOP_ID)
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
    ],
)
def test_rejects_invalid_inputs(direct_vm, direct_deploy, url, nop_id):
    contract = direct_deploy("contracts/organic_scope.py")
    with direct_vm.expect_revert():
        contract.register_and_assess(url, nop_id)
    assert contract.get_total_listings() == 0


def test_unchanged_reassessment_is_rejected(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(history_relation="UNCHANGED"))

    with direct_vm.expect_revert("Evidence package is unchanged"):
        contract.reassess(1)

    assert contract.get_assessment_count(1) == 1


def test_prose_only_reassessment_is_rejected(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(
            history_relation="UNCHANGED",
            product_basis="Butter Alternative",
            certified_product_summary="Processed Items: Butter Alternative",
            mapping_basis="The named product appears in the Handling scope.",
            explanation="Same decision with different wording.",
        ),
    )

    with direct_vm.expect_revert("Evidence package is unchanged"):
        contract.reassess(1)

    assert contract.get_assessment_count(1) == 1


def test_changed_official_revision_appends(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(
            official_revision="2026-08-09",
            history_relation="MATERIAL_CHANGE",
        ),
    )

    revision = contract.reassess(1)

    assert revision == 1
    assert contract.get_assessment_count(1) == 2
    assert json.loads(contract.get_assessment(1, 1))["official_revision"] == "2026-08-09"


@pytest.mark.parametrize(
    ("field", "changed_value"),
    [
        ("listing_sku", "BALT28"),
        ("certifier", "Different Certifier LLC"),
        ("operation_name", "Different Operation LLC"),
        ("scope_name", "Crops"),
    ],
)
def test_material_identity_change_appends(
    direct_vm, direct_deploy, field, changed_value
):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(
            **{field: changed_value},
            history_relation="MATERIAL_CHANGE",
        ),
    )

    revision = contract.reassess(1)

    assessment = json.loads(contract.get_assessment(1, revision))
    expected_value = changed_value.upper() if field == "scope_name" else changed_value
    assert revision == 1
    assert assessment[field] == expected_value
    assert assessment["history_relation"] == "MATERIAL_CHANGE"
    assert contract.get_assessment_count(1) == 2


def test_invalid_history_relation_appends_unresolved(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(history_relation="INITIAL"))

    revision = contract.reassess(1)

    assessment = json.loads(contract.get_assessment(1, revision))
    assert assessment["history_relation"] == "AMBIGUOUS"
    assert assessment["outcome"] == "UNRESOLVED"
    assert contract.get_marketplace_eligibility(1) is False


def test_validator_disagrees_on_decisive_result(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(product_mapping="MISMATCH"))
    mock_comparative(
        direct_vm,
        False,
        {
            "product_mapping": ("MATCH", "MISMATCH"),
            "outcome": ("SUPPORTED_BY_RECORD", "SCOPE_OR_PRODUCT_MISMATCH"),
        },
    )

    assert direct_vm.run_validator() is False


def test_validator_accepts_nonconsequential_evidence_wording(direct_vm, direct_deploy):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(
        direct_vm,
        extracted(
            listing_sku="balt14",
            product_basis="Butter Alternative",
            certified_product_summary="Processed Items: Butter Alternative",
            certifier="organic certifiers, inc.",
            operation_status_effective_date="02/14/2022",
            scope_effective_date="07/15/2022",
            official_revision="Operation Profile updated 06/09/2026",
            mapping_basis="The named product appears in the Handling scope.",
            explanation="Same supported outcome with different evidence wording.",
        ),
    )
    mock_comparative(
        direct_vm,
        True,
        {
            "listing_sku": ("BALT14", "balt14"),
            "product_basis": (
                "Organic coconut oil and organic red palm oil",
                "Butter Alternative",
            ),
            "certifier": (
                "Organic Certifiers, Inc.",
                "organic certifiers, inc.",
            ),
        },
    )

    assert direct_vm.run_validator() is True


@pytest.mark.parametrize(
    ("field", "conflicting_value"),
    [
        ("certifier", "[WFCFO] Where Food Comes From Organic"),
        ("listing_sku", "BALT28"),
    ],
)
def test_validator_rejects_conflicting_evidence_identity(
    direct_vm, direct_deploy, field, conflicting_value
):
    contract = deploy(direct_vm, direct_deploy)
    contract.register_and_assess(LISTING_URL, NOP_ID)
    direct_vm.clear_mocks()
    register_mocks(direct_vm, extracted(**{field: conflicting_value}))
    mock_comparative(
        direct_vm,
        False,
        {field: (extracted()[field], conflicting_value)},
    )

    assert direct_vm.run_validator() is False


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
    contract.register_and_assess(LISTING_URL, NOP_ID)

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
    contract.register_and_assess(LISTING_URL, NOP_ID)

    assessment = json.loads(contract.get_current_assessment(1))
    assert assessment["operation_status_effective_date"] == ""
    assert assessment["evidence_complete"] is False
    assert assessment["outcome"] == "UNRESOLVED"


def test_unavailable_source_does_not_write(direct_vm, direct_deploy):
    direct_vm.strict_mocks = True
    contract = direct_deploy("contracts/organic_scope.py")

    with pytest.raises(Exception):
        contract.register_and_assess(LISTING_URL, NOP_ID)

    assert contract.get_total_listings() == 0
