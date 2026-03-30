"""
Document processing service.
Handles text extraction from PDF, DOCX, and image files using EasyOCR.
"""
import os
import re
import tempfile
from pathlib import Path

import fitz  # PyMuPDF
from docx import Document as DocxDocument


# Lazy-load EasyOCR (heavy import — takes ~2s on first call)
_ocr_reader = None


def _get_ocr_reader():
    """Lazily initialize EasyOCR reader to avoid slow startup."""
    global _ocr_reader
    if _ocr_reader is None:
        import easyocr
        print("[OCR] Initializing EasyOCR (first time may download models)...")
        _ocr_reader = easyocr.Reader(["en"], gpu=False)
        print("[OCR] EasyOCR ready.")
    return _ocr_reader


# ─── File format handlers ──────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from a PDF file using PyMuPDF."""
    text_parts = []
    with fitz.open(stream=file_bytes, filetype="pdf") as doc:
        for page in doc:
            text_parts.append(page.get_text("text"))
    raw_text = "\n".join(text_parts)

    # If PDF has little text (scanned document), fall back to OCR
    if len(raw_text.strip()) < 50:
        return extract_text_from_pdf_ocr(file_bytes)

    return raw_text


def extract_text_from_pdf_ocr(file_bytes: bytes) -> str:
    """Extract text from a scanned PDF by rendering pages to images and OCR-ing."""
    reader = _get_ocr_reader()
    text_parts = []
    with fitz.open(stream=file_bytes, filetype="pdf") as doc:
        for page_num, page in enumerate(doc):
            # Render page to image at 300 DPI
            pix = page.get_pixmap(dpi=300)
            img_bytes = pix.tobytes("png")

            # Write to temp file for EasyOCR
            with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
                tmp.write(img_bytes)
                tmp_path = tmp.name

            try:
                results = reader.readtext(tmp_path, detail=0)
                text_parts.extend(results)
            finally:
                os.unlink(tmp_path)

    return "\n".join(text_parts)


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract text from a DOCX file."""
    with tempfile.NamedTemporaryFile(suffix=".docx", delete=False) as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name

    try:
        doc = DocxDocument(tmp_path)
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n".join(paragraphs)
    finally:
        os.unlink(tmp_path)


def extract_text_from_image(file_bytes: bytes, filename: str) -> str:
    """Extract text from an image file using EasyOCR."""
    reader = _get_ocr_reader()
    ext = Path(filename).suffix.lower()

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name

    try:
        results = reader.readtext(tmp_path, detail=0)
        return "\n".join(results)
    finally:
        os.unlink(tmp_path)


# ─── Main extraction dispatcher ────────────────────────────────────────────

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".doc", ".png", ".jpg", ".jpeg", ".bmp", ".tiff", ".tif", ".webp"}

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".bmp", ".tiff", ".tif", ".webp"}


def extract_text(file_bytes: bytes, filename: str) -> str:
    """
    Extract text from a file based on its extension.
    Returns the raw extracted text.
    """
    ext = Path(filename).suffix.lower()

    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported file type: {ext}. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}")

    if ext == ".pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext in {".docx", ".doc"}:
        return extract_text_from_docx(file_bytes)
    elif ext in IMAGE_EXTENSIONS:
        return extract_text_from_image(file_bytes, filename)
    else:
        raise ValueError(f"Unsupported file type: {ext}")


# ─── Text preprocessing ────────────────────────────────────────────────────

# Common header/footer patterns in medical documents
HEADER_FOOTER_PATTERNS = [
    r"(?i)^page\s*\d+\s*(of\s*\d+)?$",
    r"(?i)^confidential.*$",
    r"(?i)^printed\s+(on|at|by).*$",
    r"(?i)^\d{1,2}[/\-]\d{1,2}[/\-]\d{2,4}\s*\d{1,2}:\d{2}.*$",  # dates with times
    r"(?i)^(hospital|clinic|medical\s+center)\s+name.*$",
    r"(?i)^(fax|phone|tel|address):.*$",
    r"(?i)^report\s+(generated|printed|created).*$",
    r"(?i)^_{3,}$",  # lines of underscores
    r"(?i)^-{3,}$",  # lines of dashes
    r"(?i)^={3,}$",  # lines of equals
    r"(?i)^mrn\s*#?\s*:?\s*[\dA-Z-]+$",  # MRN numbers alone on a line
]


def preprocess_text(raw_text: str) -> str:
    """
    Clean and preprocess extracted medical document text.
    - Removes common headers/footers
    - Normalizes whitespace
    - Converts to lowercase
    """
    lines = raw_text.split("\n")
    cleaned_lines = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        # Skip lines matching header/footer patterns
        is_header_footer = False
        for pattern in HEADER_FOOTER_PATTERNS:
            if re.match(pattern, stripped):
                is_header_footer = True
                break

        if not is_header_footer:
            cleaned_lines.append(stripped)

    # Join and normalize
    text = "\n".join(cleaned_lines)

    # Collapse multiple blank lines
    text = re.sub(r"\n{3,}", "\n\n", text)

    # Normalize whitespace within lines
    text = re.sub(r"[ \t]+", " ", text)

    # Convert to lowercase
    text = text.lower()

    return text.strip()
