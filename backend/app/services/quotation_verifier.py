from __future__ import annotations

import re
from dataclasses import dataclass

from app.models.schemas import (
    HighlightSpan,
    QuoteSource,
    RawConflictItem,
    RawExtractedRequirement,
    RejectedClaim,
    VerificationSummary,
    VerifiedConflict,
    VerifiedRequirement,
)


@dataclass(frozen=True)
class MatchedQuote:
    exact_slice: str
    source: QuoteSource
    start_index: int
    end_index: int


def find_verified_quote(
    quote: str,
    preferred_source: QuoteSource,
    original_request: str,
    client_response: str | None = None,
) -> MatchedQuote | None:
    """
    Verify that `quote` appears verbatim (or with minor whitespace/casing normalization)
    inside the declared source text, falling back to the secondary source if present.
    Returns the exact slice from the source text and its exact character offsets, or None.
    """
    candidate = quote.strip().strip('"').strip("'")
    if len(candidate) < 2:
        return None

    sources_order: list[tuple[QuoteSource, str]] = []
    if preferred_source == QuoteSource.CLIENT_RESPONSE and client_response:
        sources_order.append((QuoteSource.CLIENT_RESPONSE, client_response))
        sources_order.append((QuoteSource.ORIGINAL_REQUEST, original_request))
    else:
        sources_order.append((QuoteSource.ORIGINAL_REQUEST, original_request))
        if client_response:
            sources_order.append((QuoteSource.CLIENT_RESPONSE, client_response))

    for source_enum, text in sources_order:
        # 1. Exact case-sensitive match
        idx = text.find(candidate)
        if idx != -1:
            return MatchedQuote(
                exact_slice=text[idx : idx + len(candidate)],
                source=source_enum,
                start_index=idx,
                end_index=idx + len(candidate),
            )

        # 2. Case-insensitive + flexible whitespace match mapped back to exact indices
        tokens = re.findall(r"\S+", candidate)
        if not tokens:
            continue
        pattern = r"\s+".join(re.escape(tok) for tok in tokens)
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            start, end = match.span()
            return MatchedQuote(
                exact_slice=text[start:end],
                source=source_enum,
                start_index=start,
                end_index=end,
            )

    return None


def verify_extractions(
    raw_requirements: list[RawExtractedRequirement],
    raw_conflicts: list[RawConflictItem],
    original_request: str,
    client_response: str | None = None,
) -> tuple[
    list[VerifiedRequirement],
    list[VerifiedRequirement],
    list[VerifiedConflict],
    list[HighlightSpan],
    VerificationSummary,
]:
    """
    Verify every extracted requirement and conflict quote against original source texts.
    Unsupported quotations are strictly rejected and recorded in VerificationSummary.
    """
    confirmed: list[VerifiedRequirement] = []
    unclear: list[VerifiedRequirement] = []
    verified_conflicts: list[VerifiedConflict] = []
    rejected: list[RejectedClaim] = []
    highlights: list[HighlightSpan] = []

    total_extracted = len(raw_requirements) + len(raw_conflicts)

    for idx, req in enumerate(raw_requirements, start=1):
        matched = find_verified_quote(
            quote=req.supporting_quote,
            preferred_source=req.source,
            original_request=original_request,
            client_response=client_response,
        )
        if matched is None:
            rejected.append(
                RejectedClaim(
                    title=req.title,
                    attempted_quote=req.supporting_quote,
                    source=req.source,
                    reason="Supporting quotation could not be verified verbatim in the provided text.",
                )
            )
            continue

        req_id = req.id.strip() or f"req-{idx}"
        verified = VerifiedRequirement(
            id=req_id,
            title=req.title.strip(),
            description=req.description.strip(),
            label=req.label,
            category=req.category,
            supporting_quote=matched.exact_slice,
            source=matched.source,
            start_index=matched.start_index,
            end_index=matched.end_index,
            ambiguity_reason=(
                req.ambiguity_reason.strip()
                if req.label == "UNCLEAR" and req.ambiguity_reason
                else ("Expression is underspecified and requires concrete criteria." if req.label == "UNCLEAR" else None)
            ),
            vague_terms=[term.strip() for term in req.vague_terms if term.strip()],
        )

        if verified.label == "CONFIRMED":
            confirmed.append(verified)
        else:
            unclear.append(verified)

        highlights.append(
            HighlightSpan(
                id=f"hl-{req_id}",
                source=verified.source,
                start_index=verified.start_index,
                end_index=verified.end_index,
                label=verified.label,
                requirement_id=verified.id,
                title=verified.title,
                quote=verified.supporting_quote,
            )
        )

    for idx, conflict in enumerate(raw_conflicts, start=1):
        first_match = find_verified_quote(
            quote=conflict.first_quote,
            preferred_source=conflict.first_source,
            original_request=original_request,
            client_response=client_response,
        )
        second_match = find_verified_quote(
            quote=conflict.second_quote,
            preferred_source=conflict.second_source,
            original_request=original_request,
            client_response=client_response,
        )
        if first_match is None or second_match is None:
            rejected.append(
                RejectedClaim(
                    title=conflict.title,
                    attempted_quote=f"{conflict.first_quote} / {conflict.second_quote}",
                    source=conflict.first_source,
                    reason="One or both conflict quotations could not be verified in the provided text.",
                )
            )
            continue

        conf_id = conflict.id.strip() or f"conf-{idx}"
        verified_conflict = VerifiedConflict(
            id=conf_id,
            title=conflict.title.strip(),
            description=conflict.description.strip(),
            first_quote=first_match.exact_slice,
            first_source=first_match.source,
            first_start_index=first_match.start_index,
            first_end_index=first_match.end_index,
            second_quote=second_match.exact_slice,
            second_source=second_match.source,
            second_start_index=second_match.start_index,
            second_end_index=second_match.end_index,
        )
        verified_conflicts.append(verified_conflict)

        highlights.append(
            HighlightSpan(
                id=f"hl-{conf_id}-1",
                source=first_match.source,
                start_index=first_match.start_index,
                end_index=first_match.end_index,
                label="CONFLICT",
                requirement_id=conf_id,
                title=f"Conflict: {verified_conflict.title}",
                quote=first_match.exact_slice,
            )
        )
        highlights.append(
            HighlightSpan(
                id=f"hl-{conf_id}-2",
                source=second_match.source,
                start_index=second_match.start_index,
                end_index=second_match.end_index,
                label="CONFLICT",
                requirement_id=conf_id,
                title=f"Conflict: {verified_conflict.title}",
                quote=second_match.exact_slice,
            )
        )

    highlights.sort(key=lambda h: (h.source.value, h.start_index, -(h.end_index - h.start_index)))

    summary = VerificationSummary(
        total_extracted=total_extracted,
        verified_count=len(confirmed) + len(unclear) + len(verified_conflicts),
        rejected_count=len(rejected),
        rejected_claims=rejected,
    )
    return confirmed, unclear, verified_conflicts, highlights, summary
