import os
from pathlib import Path

import pymupdf
import pytesseract
from PIL import Image

configured_tesseract = os.getenv("TESSERACT_CMD")

if configured_tesseract:
    pytesseract.pytesseract.tesseract_cmd = configured_tesseract
elif os.name == "nt":
    windows_tesseract = Path(
        r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    )
    if windows_tesseract.exists():
        pytesseract.pytesseract.tesseract_cmd = str(windows_tesseract)
else:
    pytesseract.pytesseract.tesseract_cmd = "tesseract"


def extract_document_text(file_path):
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError("Document file not found")

    extension = path.suffix.lower()

    if extension == ".pdf":
        text_parts = []

        with pymupdf.open(path) as pdf:
            for page in pdf:
                page_text = page.get_text().strip()

                if page_text:
                    text_parts.append(page_text)
                else:
                    pix = page.get_pixmap(
                        matrix=pymupdf.Matrix(2, 2),
                        alpha=False
                    )
                    image = Image.frombytes(
                        "RGB",
                        [pix.width, pix.height],
                        pix.samples
                    )
                    page_text = pytesseract.image_to_string(
                        image,
                        lang="eng"
                    ).strip()
                    text_parts.append(page_text)

        return "\n".join(text_parts).strip()

    if extension in [".png", ".jpg", ".jpeg", ".webp"]:
        with Image.open(path) as image:
            return pytesseract.image_to_string(
                image,
                lang="eng"
            ).strip()

    if extension == ".txt":
        return path.read_text(
            encoding="utf-8",
            errors="replace"
        ).strip()

    raise ValueError("Text extraction is not supported for this file type")
