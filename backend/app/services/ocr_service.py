import os
import logging
import openpyxl
import pandas as pd
import pdfplumber
from docx import Document
from pypdf import PdfReader
from PIL import Image
import pytesseract

import google.generativeai as genai
from ..core.config import settings

logger = logging.getLogger("indusmind.ocr")

# Configure tesseract command if specified
if settings.TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD

class OCRService:
    def extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text from PDF file page-by-page. Formats page tags for citation tracking."""
        text = ""
        try:
            with pdfplumber.open(file_path) as pdf:
                for idx, page in enumerate(pdf.pages):
                    page_text = page.extract_text()
                    if page_text:
                        text += f"--- Page {idx + 1} ---\n{page_text}\n"
        except Exception as e:
            logger.error(f"Error reading PDF with pdfplumber: {e}. Trying PdfReader fallback.")
            try:
                reader = PdfReader(file_path)
                for idx, page in enumerate(reader.pages):
                    extracted = page.extract_text()
                    if extracted:
                        text += f"--- Page {idx + 1} ---\n{extracted}\n"
            except Exception as fallback_err:
                logger.error(f"PdfReader fallback failed: {fallback_err}")
            
        # Fallback to OCR if direct text extraction is empty
        if not text.strip() or text.replace("\n", "").strip() == "":
            logger.info("PDF direct extraction was empty. Attempting OCR fallback...")
            text = self.ocr_pdf_fallback(file_path)
            
        return text

    def ocr_pdf_fallback(self, file_path: str) -> str:
        """Convert scanned PDF pages to images and perform OCR, recording page tags."""
        text = ""
        try:
            from pdf2image import convert_from_path
            pages = convert_from_path(file_path, 150)
            for i, page_img in enumerate(pages):
                logger.info(f"OCRing PDF page {i+1}")
                page_text = self.extract_text_from_image_pil(page_img)
                text += f"--- Page {i + 1} ---\n{page_text}\n"
        except Exception as e:
            logger.error(f"Failed PDF OCR fallback: {e}")
            text = "[Empty Scanned Document - OCR Tool Missing on Server]"
        return text

    def extract_text_from_docx(self, file_path: str) -> str:
        """Extract text from Microsoft Word DOCX file."""
        try:
            doc = Document(file_path)
            full_text = []
            for para in doc.paragraphs:
                full_text.append(para.text)
            return "\n".join(full_text)
        except Exception as e:
            logger.error(f"Error reading Word document: {e}")
            return ""

    def extract_text_from_xlsx(self, file_path: str) -> str:
        """Extract Excel spreadsheet data using pandas."""
        try:
            excel_file = pd.ExcelFile(file_path)
            sheets = []
            for sheet_name in excel_file.sheet_names:
                df = pd.read_excel(file_path, sheet_name=sheet_name)
                # Convert sheet data frame to string without index
                sheets.append(f"--- Sheet: {sheet_name} ---\n{df.to_string(index=False)}")
            return "\n\n".join(sheets)
        except Exception as e:
            logger.error(f"Error reading Excel sheet via pandas: {e}. Trying openpyxl fallback.")
            try:
                wb = openpyxl.load_workbook(file_path, read_only=True)
                sheet_contents = []
                for sheet in wb.sheetnames:
                    ws = wb[sheet]
                    sheet_contents.append(f"--- Sheet: {sheet} ---")
                    for row in ws.iter_rows(values_only=True):
                        row_str = " | ".join([str(val) if val is not None else "" for val in row])
                        if row_str.strip(" |"):
                            sheet_contents.append(row_str)
                return "\n".join(sheet_contents)
            except Exception as backup_err:
                logger.error(f"openpyxl fallback failed: {backup_err}")
                return ""

    def extract_text_from_csv(self, file_path: str) -> str:
        """Extract text from CSV files using pandas."""
        try:
            df = pd.read_csv(file_path)
            return f"--- CSV Data ---\n{df.to_string(index=False)}"
        except Exception as e:
            logger.error(f"Error reading CSV file via pandas: {e}")
            return ""

    def extract_text_from_image(self, file_path: str) -> str:
        """Extract text from image path."""
        try:
            img = Image.open(file_path)
            return self.extract_text_from_image_pil(img)
        except Exception as e:
            logger.error(f"Error loading image {file_path}: {e}")
            return ""

    def extract_text_from_image_pil(self, img: Image.Image) -> str:
        """OCR image using Tesseract or Gemini Vision fallback."""
        # 1. Try local tesseract
        try:
            text = pytesseract.image_to_string(img)
            if text.strip():
                return text
        except Exception as t_err:
            logger.warning(f"Local pytesseract OCR failed/not installed: {t_err}. Trying Gemini Vision fallback...")

        # 2. Try Gemini Vision fallback if API Key is configured
        if settings.GEMINI_API_KEY:
            try:
                model = genai.GenerativeModel("models/gemini-1.5-flash")
                img.thumbnail((1600, 1600))
                response = model.generate_content([
                    "Extract and return all legible text from this document image in order. Do not write summary or explanations.",
                    img
                ])
                if response.text:
                    return response.text
            except Exception as g_err:
                logger.error(f"Gemini Vision fallback failed: {g_err}")

        return "[Image text extraction failed: no OCR engine available]"

    def extract_text(self, file_path: str, file_type: str) -> str:
        """Route to appropriate extractor based on file type extension."""
        ft = file_type.lower().strip(".")
        if ft in ("pdf",):
            return self.extract_text_from_pdf(file_path)
        elif ft in ("docx", "doc"):
            return self.extract_text_from_docx(file_path)
        elif ft in ("xlsx", "xls"):
            return self.extract_text_from_xlsx(file_path)
        elif ft in ("csv",):
            return self.extract_text_from_csv(file_path)
        elif ft in ("png", "jpg", "jpeg", "bmp", "tiff"):
            return self.extract_text_from_image(file_path)
        else:
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    return f.read()
            except Exception:
                return f"[Unsupported document type: {ft}]"

ocr_service = OCRService()
