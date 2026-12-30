#!/usr/bin/env python3
"""
High-Resolution Watermark-Cleaned Single-Page PDF Renderer for Sri Lankan A/L MCQ Vision
----------------------------------------------------------------------------------------
Renders each page of an exam PDF at 250 DPI using PyMuPDF, removes colored site watermarks
(e.g., light-blue www.alevelapi.com / PastPapers overlays) using OpenCV while preserving
every crisp black Sinhala diacritic, tiny superscript/subscript, fraction bar, and neutral-gray
diagram shading, and skips pure promotional/QR ad tail pages.

Usage:
  python renderCleanPdfPages.py <pdf_path> <out_dir> [dpi]
"""
import json
import os
import sys
import pymupdf
import cv2
import numpy as np


def clean_watermark(rgb_img):
    """Removes light-blue / colored promotional watermarks while preserving black ink & gray shading."""
    bgr = cv2.cvtColor(rgb_img, cv2.COLOR_RGB2BGR)
    b, g, r = cv2.split(bgr)
    b_i = b.astype(np.int16)
    g_i = g.astype(np.int16)
    r_i = r.astype(np.int16)

    max_c = np.maximum(np.maximum(r_i, g_i), b_i)
    min_c = np.minimum(np.minimum(r_i, g_i), b_i)
    chroma = max_c - min_c

    is_colored_wm = (chroma > 18) & (min_c > 135)
    is_light_blue = (b_i - r_i > 15) & (r_i > 145)
    is_paper = min_c > 244

    cleaned = bgr.copy()
    cleaned[is_colored_wm | is_light_blue | is_paper] = (255, 255, 255)
    return cleaned


def is_promo_tail_page(rgb_img, cleaned_bgr, page_index, total_pages):
    """Detects colorful ad/QR tail pages (e.g. AlevelApi last page) that contain no exam border box."""
    if page_index != total_pages - 1 or total_pages < 3:
        return False
    h, w = cleaned_bgr.shape[:2]
    gray = cv2.cvtColor(cleaned_bgr, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 185, 255, cv2.THRESH_BINARY_INV)
    col_sums = np.sum(ink > 0, axis=0) / float(h)
    has_left = len(np.where(col_sums[int(w * 0.03):int(w * 0.12)] > 0.55)[0]) > 0
    has_right = len(np.where(col_sums[int(w * 0.88):int(w * 0.97)] > 0.55)[0]) > 0
    if has_left and has_right:
        return False
    hsv = cv2.cvtColor(rgb_img, cv2.COLOR_RGB2HSV)
    colored_ratio = float(np.mean((hsv[:, :, 1] > 70) & (hsv[:, :, 2] < 245)))
    return colored_ratio > 0.025


def main():
    if len(sys.argv) < 3:
        print(json.dumps({'success': False, 'error': 'Usage: renderCleanPdfPages.py <pdf_path> <out_dir> [dpi]'}))
        sys.exit(1)

    pdf_path = sys.argv[1]
    out_dir = sys.argv[2]
    dpi = max(180, min(300, int(sys.argv[3]))) if len(sys.argv) > 3 else 250

    os.makedirs(out_dir, exist_ok=True)
    doc = pymupdf.open(pdf_path)
    total = len(doc)
    scale = dpi / 72.0
    mat = pymupdf.Matrix(scale, scale)

    pages = []
    skipped = []
    for idx in range(total):
        page = doc[idx]
        pix = page.get_pixmap(matrix=mat, alpha=False)
        rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
        cleaned = clean_watermark(rgb)

        if is_promo_tail_page(rgb, cleaned, idx, total):
            skipped.append(idx + 1)
            continue

        out_path = os.path.join(out_dir, f"page_{idx + 1:02d}.png")
        # PNG compression 3 is fast and lossless for crisp thin math/Sinhala strokes
        cv2.imwrite(out_path, cleaned, [cv2.IMWRITE_PNG_COMPRESSION, 3])
        pages.append({
            'path': out_path,
            'page': idx + 1,
            'mime_type': 'image/png',
            'width': int(cleaned.shape[1]),
            'height': int(cleaned.shape[0]),
        })

    doc.close()
    print(json.dumps({
        'success': True,
        'total_pages': total,
        'dpi': dpi,
        'pages': pages,
        'skipped_pages': skipped,
    }))


if __name__ == '__main__':
    main()
