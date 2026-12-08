from app.models.schemas import (
    QuoteSource,
    RawConflictItem,
    RawExtractedRequirement,
    RequirementCategory,
)
from app.services.quotation_verifier import find_verified_quote, verify_extractions


def test_exact_quote_verification_returns_verbatim_slice_and_indices():
    original = "We need a client portal where users can download monthly PDF reports."
    match = find_verified_quote(
        quote="download monthly PDF reports",
        preferred_source=QuoteSource.ORIGINAL_REQUEST,
        original_request=original,
    )
    assert match is not None
    assert match.exact_slice == "download monthly PDF reports"
    assert original[match.start_index : match.end_index] == "download monthly PDF reports"
    assert match.source == QuoteSource.ORIGINAL_REQUEST


def test_whitespace_and_case_normalized_match_recovers_exact_original_text():
    original = "Please build a   Clean Dashboard   with CSV Export."
    match = find_verified_quote(
        quote="clean dashboard with csv export",
        preferred_source=QuoteSource.ORIGINAL_REQUEST,
        original_request=original,
    )
    assert match is not None
    assert match.exact_slice == "Clean Dashboard   with CSV Export"


def test_unsupported_quote_is_strictly_rejected():
    original = "Build a simple portfolio website with a contact form."
    raw_reqs = [
        RawExtractedRequirement(
            id="req-1",
            title="Contact Form",
            description="Visitor contact form",
            label="CONFIRMED",
            category=RequirementCategory.FEATURE,
            supporting_quote="contact form",
            source=QuoteSource.ORIGINAL_REQUEST,
        ),
        RawExtractedRequirement(
            id="req-2",
            title="Stripe Billing",
            description="Hallucinated payment requirement",
            label="CONFIRMED",
            category=RequirementCategory.FEATURE,
            supporting_quote="integrate Stripe recurring billing",
            source=QuoteSource.ORIGINAL_REQUEST,
        ),
    ]

    confirmed, unclear, conflicts, highlights, summary = verify_extractions(
        raw_requirements=raw_reqs,
        raw_conflicts=[],
        original_request=original,
    )

    assert len(confirmed) == 1
    assert confirmed[0].title == "Contact Form"
    assert len(unclear) == 0
    assert len(conflicts) == 0
    assert len(highlights) == 1
    assert summary.total_extracted == 2
    assert summary.verified_count == 1
    assert summary.rejected_count == 1
    assert summary.rejected_claims[0].title == "Stripe Billing"


def test_answer_loop_preserves_and_corrects_source_attribution():
    original = "We need a mobile-friendly booking page quickly."
    reply = "Target launch date is October 15, 2026 with SendGrid reminders."

    raw_reqs = [
        RawExtractedRequirement(
            id="req-1",
            title="Fast Timeline",
            description="Requested quickly",
            label="UNCLEAR",
            category=RequirementCategory.DEADLINE,
            supporting_quote="booking page quickly",
            source=QuoteSource.ORIGINAL_REQUEST,
            ambiguity_reason="No exact date",
            vague_terms=["quickly"],
        ),
        RawExtractedRequirement(
            id="req-2",
            title="Target Launch Date",
            description="Launch on October 15, 2026",
            label="CONFIRMED",
            category=RequirementCategory.DEADLINE,
            supporting_quote="Target launch date is October 15, 2026",
            # Deliberately test source correction if AI tagged wrong source
            source=QuoteSource.ORIGINAL_REQUEST,
        ),
    ]

    confirmed, unclear, _, _, summary = verify_extractions(
        raw_requirements=raw_reqs,
        raw_conflicts=[],
        original_request=original,
        client_response=reply,
    )

    assert summary.rejected_count == 0
    assert len(confirmed) == 1
    assert confirmed[0].source == QuoteSource.CLIENT_RESPONSE
    assert len(unclear) == 1
    assert unclear[0].source == QuoteSource.ORIGINAL_REQUEST


def test_conflict_rejected_when_one_side_is_unverified():
    original = "Keep it simple with 3 pages only."
    raw_conflicts = [
        RawConflictItem(
            id="conf-1",
            title="Scope contradiction",
            description="3 pages vs enterprise ERP",
            first_quote="3 pages only",
            first_source=QuoteSource.ORIGINAL_REQUEST,
            second_quote="full enterprise ERP module",
            second_source=QuoteSource.ORIGINAL_REQUEST,
        )
    ]

    _, _, conflicts, _, summary = verify_extractions(
        raw_requirements=[],
        raw_conflicts=raw_conflicts,
        original_request=original,
    )
    assert len(conflicts) == 0
    assert summary.rejected_count == 1
