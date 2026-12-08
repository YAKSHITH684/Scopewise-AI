from __future__ import annotations

import textwrap
from dataclasses import dataclass

from app.models.advanced_schemas import ProposalDocument

PAGE_WIDTH = 612  # US Letter width in points
PAGE_HEIGHT = 792  # US Letter height in points
MARGIN_X = 52
TOP_Y = 740
BOTTOM_Y = 58
MAX_CHARS_BODY = 88
MAX_CHARS_HEADING = 64


@dataclass(frozen=True)
class _LineSpec:
    text: str
    font: str
    size: int
    leading: int
    color_rgb: tuple[float, float, float]


def _sanitize_pdf_text(text: str) -> str:
    """Convert Unicode punctuation into PDF WinAnsi-safe ASCII and escape PDF string delimiters."""
    replacements = {
        "\u2014": "--",
        "\u2013": "-",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2022": "-",
        "\u2026": "...",
        "\u00a0": " ",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    ascii_text = text.encode("latin-1", errors="replace").decode("latin-1")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _wrap_paragraph(
    text: str,
    width: int,
    font: str = "F1",
    size: int = 10,
    leading: int = 14,
    color_rgb: tuple[float, float, float] = (0.15, 0.18, 0.24),
    bullet_prefix: str = "",
) -> list[_LineSpec]:
    lines: list[_LineSpec] = []
    for raw_para in (text or "").splitlines() or [""]:
        cleaned = raw_para.strip()
        if not cleaned:
            lines.append(_LineSpec("", font, size, leading // 2, color_rgb))
            continue
        if bullet_prefix:
            wrapped = textwrap.wrap(
                cleaned,
                width=max(20, width - len(bullet_prefix)),
                break_long_words=True,
                break_on_hyphens=True,
            )
            for idx, chunk in enumerate(wrapped):
                prefix = bullet_prefix if idx == 0 else " " * len(bullet_prefix)
                lines.append(_LineSpec(prefix + chunk, font, size, leading, color_rgb))
        else:
            wrapped = textwrap.wrap(
                cleaned,
                width=width,
                break_long_words=True,
                break_on_hyphens=True,
            )
            for chunk in wrapped:
                lines.append(_LineSpec(chunk, font, size, leading, color_rgb))
    return lines


def _build_proposal_lines(proposal: ProposalDocument) -> list[_LineSpec]:
    lines: list[_LineSpec] = []

    # Header block
    lines.extend(
        _wrap_paragraph(
            proposal.title,
            width=MAX_CHARS_HEADING,
            font="F2",
            size=18,
            leading=22,
            color_rgb=(0.12, 0.14, 0.35),
        )
    )
    lines.extend(
        _wrap_paragraph(
            f"Prepared by: {proposal.prepared_by}  |  Prepared for: {proposal.client_name}  |  Valid for {proposal.validity_days} days",
            width=MAX_CHARS_BODY,
            font="F1",
            size=9,
            leading=14,
            color_rgb=(0.35, 0.39, 0.48),
        )
    )
    lines.append(_LineSpec("", "F1", 10, 8, (0, 0, 0)))

    def add_section(heading: str, body: str | None = None, items: list[str] | None = None) -> None:
        lines.append(_LineSpec("", "F1", 10, 6, (0, 0, 0)))
        lines.extend(
            _wrap_paragraph(
                heading,
                width=MAX_CHARS_HEADING,
                font="F2",
                size=12,
                leading=17,
                color_rgb=(0.24, 0.22, 0.65),
            )
        )
        if body is not None:
            lines.extend(_wrap_paragraph(body, width=MAX_CHARS_BODY))
        if items is not None:
            effective_items = items if items else ["To be confirmed"]
            for item in effective_items:
                lines.extend(
                    _wrap_paragraph(
                        item,
                        width=MAX_CHARS_BODY,
                        bullet_prefix="- ",
                    )
                )

    add_section("1. Executive Summary", body=proposal.executive_summary)
    add_section("2. Scope Overview", body=proposal.scope_overview)
    add_section("3. Confirmed Deliverables", items=proposal.confirmed_deliverables)
    add_section("4. In-Scope Requirements (Evidence-Grounded)", items=proposal.in_scope_requirements)
    add_section("5. Exclusions & Out-of-Scope Boundaries", items=proposal.exclusions)
    add_section("6. Assumptions Requiring Client Confirmation", items=proposal.assumptions)
    add_section("7. Estimated Timeline", body=proposal.timeline_section)
    add_section("8. Estimated Budget", body=proposal.budget_section)
    add_section("9. Acceptance Criteria", items=proposal.acceptance_criteria)
    add_section("10. Recommended Next Steps", items=proposal.next_steps)

    lines.append(_LineSpec("", "F1", 10, 10, (0, 0, 0)))
    lines.extend(
        _wrap_paragraph(
            f"Notice: {proposal.estimate_disclaimer}",
            width=MAX_CHARS_BODY,
            font="F1",
            size=8,
            leading=11,
            color_rgb=(0.40, 0.44, 0.52),
        )
    )
    return lines


def generate_proposal_pdf(proposal: ProposalDocument) -> bytes:
    """Render a ProposalDocument into a valid multi-page PDF 1.4 byte stream without external dependencies."""
    lines = _build_proposal_lines(proposal)

    pages_ops: list[list[str]] = []
    current_ops: list[str] = []
    y = TOP_Y

    for spec in lines:
        if y - spec.leading < BOTTOM_Y:
            pages_ops.append(current_ops)
            current_ops = []
            y = TOP_Y

        if spec.text:
            r, g, b = spec.color_rgb
            safe = _sanitize_pdf_text(spec.text)
            current_ops.append(
                f"BT /{spec.font} {spec.size} Tf {r:.3f} {g:.3f} {b:.3f} rg 1 0 0 1 {MARGIN_X} {y} Tm ({safe}) Tj ET"
            )
        y -= spec.leading

    if current_ops or not pages_ops:
        pages_ops.append(current_ops)

    # Build PDF objects cleanly:
    # 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, then pairs of (Page, ContentStream)
    objects: list[bytes] = []
    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")

    page_obj_ids = [5 + i * 2 for i in range(len(pages_ops))]
    kids_ref = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects.append(f"<< /Type /Pages /Kids [{kids_ref}] /Count {len(page_obj_ids)} >>".encode("ascii"))
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>")
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>")

    for idx, ops in enumerate(pages_ops):
        page_id = 5 + idx * 2
        content_id = page_id + 1
        stream_bytes = "\n".join(ops).encode("latin-1", errors="replace")
        page_dict = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >>"
        ).encode("ascii")
        content_obj = (
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        )
        objects.append(page_dict)
        objects.append(content_obj)

    output = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: list[int] = [0]
    for obj_num, obj_body in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f"{obj_num} 0 obj\n".encode("ascii"))
        output.extend(obj_body)
        output.extend(b"\nendobj\n")

    xref_offset = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    output.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        output.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    output.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(output)
