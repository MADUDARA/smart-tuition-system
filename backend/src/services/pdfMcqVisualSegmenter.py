#!/usr/bin/env python3
"""
Sri Lankan G.C.E. A/L MCQ PDF Visual Segmenter (Sinhala & English)
------------------------------------------------------------------
Renders scanned or digital A/L MCQ PDFs using PyMuPDF + OpenCV,
cleans colored site watermarks (e.g. blue AlevelApi/PastPapers watermarks),
detects individual question boundaries (1..50+) from the left question-number
gutter, detects diagrams/graphs, and saves crisp per-question PNG cards plus
a left-gutter digit strip for optional fast OCR verification.

Usage:
  python pdfMcqVisualSegmenter.py <pdf_path> <output_dir> [expected_count]

Outputs JSON on stdout.
"""

import json
import os
import sys
import math
import pymupdf  # PyMuPDF
import cv2
import numpy as np


def clean_watermark_and_binarize(rgb_img):
    """
    Removes light-blue/colored site watermarks and faint scan noise while
    keeping crisp black/dark-gray exam text, math formulas, and diagrams.
    Returns (cleaned_bgr, binary_ink_mask_uint8_255_is_ink).
    """
    bgr = cv2.cvtColor(rgb_img, cv2.COLOR_RGB2BGR)
    b, g, r = cv2.split(bgr)
    b_i = b.astype(np.int16)
    g_i = g.astype(np.int16)
    r_i = r.astype(np.int16)

    # Colored watermark pixels (e.g., light blue/cyan/purple stamps/logos) have
    # noticeable chroma difference while black/dark-gray exam ink has low chroma.
    max_c = np.maximum(np.maximum(r_i, g_i), b_i)
    min_c = np.minimum(np.minimum(r_i, g_i), b_i)
    chroma = max_c - min_c

    # Only remove light colored site watermarks (e.g. sky-blue AlevelApi overlay, RGB ~ 200,220,248)
    # and pure white scan background, preserving crisp neutral-gray anti-aliased Sinhala strokes & minus signs.
    is_colored_watermark = (chroma > 20) & (min_c > 140)
    is_light_blue_tint = (b_i - r_i > 18) & (r_i > 150)
    is_paper_bg = min_c > 242

    cleaned = bgr.copy()
    mask_whiten = is_colored_watermark | is_light_blue_tint | is_paper_bg
    cleaned[mask_whiten] = (255, 255, 255)

    gray = cv2.cvtColor(cleaned, cv2.COLOR_BGR2GRAY)
    # Dark ink binary mask for layout/segmentation analysis (255 = ink, 0 = background)
    _, ink = cv2.threshold(gray, 185, 255, cv2.THRESH_BINARY_INV)
    return cleaned, ink


def detect_exam_frame(ink, page_index):
    """
    Finds the inner exam content frame (x1, y1, x2, y2).
    Sri Lankan DOE A/L papers have a crisp outer rectangular border box on every page
    (pages 1..10), and page 1 has a horizontal divider below the instructions box.
    Falls back cleanly to standard page margins if borderless.
    """
    h, w = ink.shape
    x1, y1, x2, y2 = int(w * 0.04), int(h * 0.05), int(w * 0.96), int(h * 0.94)

    # Detect long vertical lines near left (4%..12%) and right (88%..96%)
    col_sums = np.sum(ink > 0, axis=0) / float(h)
    left_candidates = np.where(col_sums[int(w * 0.03):int(w * 0.12)] > 0.55)[0]
    right_candidates = np.where(col_sums[int(w * 0.88):int(w * 0.97)] > 0.55)[0]

    has_box = False
    if len(left_candidates) > 0 and len(right_candidates) > 0:
        has_box = True
        x1 = int(w * 0.03) + int(left_candidates[-1]) + 4
        x2 = int(w * 0.88) + int(right_candidates[0]) - 4

    # Detect top/bottom horizontal borders
    row_sums = np.sum(ink[:, x1:x2] > 0, axis=1) / float(max(1, x2 - x1))
    top_lines = np.where(row_sums[int(h * 0.03):int(h * 0.12)] > 0.60)[0]
    bot_lines = np.where(row_sums[int(h * 0.85):int(h * 0.97)] > 0.60)[0]

    if len(top_lines) > 0:
        y1 = int(h * 0.03) + int(top_lines[-1]) + 6
    if len(bot_lines) > 0:
        y2 = int(h * 0.85) + int(bot_lines[0]) - 6

    # On page 1 (cover/instructions page), look for the SOLID horizontal divider line
    # separating instructions from Question 1 (between 28% and 56% of page height).
    # Require >= 72% solid ink coverage AND a long continuous horizontal line segment
    # so dense Sinhala/English text rows are never mistaken for a separator line.
    if page_index == 0:
        search_top = int(h * 0.28)
        search_bot = int(h * 0.56)
        candidate_lines = np.where(row_sums[search_top:search_bot] > 0.72)[0]
        solid_dividers = []
        frame_span = max(1, x2 - x1)
        for rel_y in candidate_lines:
            abs_y = search_top + int(rel_y)
            # Check continuous run using small horizontal closing (bridges 4px scan breaks)
            row_strip = ink[max(0, abs_y - 1):min(h, abs_y + 2), x1:x2]
            collapsed = (np.max(row_strip, axis=0) > 0).astype(np.uint8)
            # Dilate 1D by 4px to bridge tiny scan noise
            kernel_1d = np.ones((1, 9), dtype=np.uint8)
            closed = cv2.morphologyEx(collapsed.reshape(1, -1), cv2.MORPH_CLOSE, kernel_1d)[0]
            # Longest contiguous run of 1s
            padded = np.concatenate(([0], closed, [0]))
            diffs = np.diff(padded)
            starts = np.where(diffs == 1)[0]
            ends = np.where(diffs == -1)[0]
            longest = int(np.max(ends - starts)) if len(starts) > 0 else 0
            if longest > frame_span * 0.65:
                solid_dividers.append(abs_y)
        if solid_dividers:
            y1 = solid_dividers[-1] + 8

    # Also check if there is a "* * *" end-of-paper marker on the last question page
    # (we'll trim trailing blank space per crop anyway)
    return x1, y1, x2, y2, has_box


def is_promo_or_non_question_page(rgb_img, ink, has_box, page_index, total_pages):
    """
    Detects promotional cover/tail pages (e.g., AlevelApi QR code ad page)
    that have large colored graphics/QR blocks and no exam border box.
    """
    if page_index == total_pages - 1 and total_pages >= 3 and not has_box:
        # Check proportion of saturated/colored pixels (logos, blue banners, buttons)
        hsv = cv2.cvtColor(rgb_img, cv2.COLOR_RGB2HSV)
        colored_ratio = float(np.mean((hsv[:, :, 1] > 70) & (hsv[:, :, 2] < 245)))
        if colored_ratio > 0.025:
            return True
    return False


def find_question_anchors_on_page(ink, x1, y1, x2, y2, page_index):
    """
    Finds vertical Y-start positions of MCQ questions on a page by scanning
    the narrow left question-number gutter where '1.', '2.', ..., '50.' sit.
    """
    frame_w = x2 - x1
    frame_h = y2 - y1
    if frame_w < 200 or frame_h < 200:
        return []

    # Question numbers sit in the left margin band: ~0.4% to ~4.6% inside the frame
    # Let's inspect horizontal ink profile in the left 12% of the frame to auto-locate
    # the exact question-number gutter vs indented body column!
    body_ink = ink[y1:y2, x1:x2]

    # Measure vertical density of ink per x-column in the leftmost 10%
    left_band_w = int(frame_w * 0.10)
    col_ink_rows = np.sum(body_ink[:, :left_band_w] > 0, axis=0)

    # Typically, question numbers ("1." .. "50.") occupy x ≈ 0.5%..4.0% of frame_w,
    # followed by a narrow whitespace valley around 3.8%..5.5%, and then dense text starting ~5.0%..7.0%.
    # Find the rightmost edge of the number gutter (valley before main text column).
    search_start = max(8, int(frame_w * 0.025))
    search_end = max(search_start + 10, int(frame_w * 0.075))
    valley_slice = col_ink_rows[search_start:search_end]

    if len(valley_slice) > 0:
        # Smooth a bit and pick the minimum column (whitespace gap between "12." and question text)
        kernel = np.ones(5) / 5.0
        smoothed = np.convolve(valley_slice, kernel, mode='same')
        valley_rel = int(np.argmin(smoothed))
        gutter_right = search_start + valley_rel
    else:
        gutter_right = int(frame_w * 0.045)

    gutter_left = max(2, int(frame_w * 0.003))
    gutter_right = max(gutter_left + 16, min(int(frame_w * 0.065), gutter_right))

    gutter = body_ink[:, gutter_left:gutter_right]

    # Find horizontal bands of ink in the gutter (each question number is ~16-36px tall at 200 DPI)
    row_has_ink = np.sum(gutter > 0, axis=1) >= 2

    # Group contiguous rows (bridging 3px vertical gaps inside digits/dots)
    bands = []
    in_band = False
    start_r = 0
    gap = 0
    for r_idx, has_val in enumerate(row_has_ink):
        if has_val:
            if not in_band:
                in_band = True
                start_r = r_idx
            gap = 0
        else:
            if in_band:
                gap += 1
                if gap > 5:
                    end_r = r_idx - gap
                    bands.append((start_r, end_r))
                    in_band = False
                    gap = 0
    if in_band:
        bands.append((start_r, len(row_has_ink) - 1))

    anchors = []
    for r_start, r_end in bands:
        band_h = r_end - r_start + 1
        # A printed question number at 200 DPI is typically 12..48 px tall
        if band_h < 10 or band_h > 65:
            continue

        patch = gutter[r_start:r_end + 1, :]
        ink_px = int(np.sum(patch > 0))
        if ink_px < 18:
            continue

        # Check width of the ink cluster inside the gutter
        cols_nz = np.where(np.sum(patch > 0, axis=0) > 0)[0]
        if len(cols_nz) == 0:
            continue
        band_w = int(cols_nz[-1] - cols_nz[0] + 1)
        if band_w < 5 or band_w > int(frame_w * 0.055):
            continue

        # Must also have actual question text to the right on roughly the same baseline!
        right_check_y1 = max(0, r_start - 10)
        right_check_y2 = min(frame_h, r_end + 16)
        right_text_band = body_ink[right_check_y1:right_check_y2, gutter_right:min(frame_w, gutter_right + int(frame_w * 0.55))]
        right_ink = int(np.sum(right_text_band > 0))
        if right_ink < 90:
            continue

        # Must not be a huge diagram/graph y-axis bleeding into the gutter
        # (a graph axis extends vertically well below/above; already filtered by band_h <= 65)
        abs_y = y1 + r_start
        # Ignore very bottom 3% footer artifacts
        if abs_y > y2 - 35:
            continue

        # Merge if impossibly close (< 55 px) to previous anchor (a single question + 5 options is >= 70 px)
        if anchors and (abs_y - anchors[-1]['y']) < 55:
            continue

        anchors.append({
            'y': abs_y,
            'y_end_num': y1 + r_end,
            'x_gutter_left': x1 + gutter_left,
            'x_gutter_right': x1 + gutter_right,
            'band_h': band_h,
            'band_w': band_w,
        })

    return anchors


def detect_has_diagram(crop_ink):
    """
    Heuristic to flag whether a cropped question contains a physics/maths diagram,
    circuit, graph, or truth table (large connected components or tall vertical/horizontal lines).
    """
    h, w = crop_ink.shape
    if h < 40 or w < 40:
        return False
    # Look for connected components larger than typical text characters
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(crop_ink, connectivity=8)
    for idx in range(1, num_labels):
        cw = stats[idx, cv2.CC_STAT_WIDTH]
        ch = stats[idx, cv2.CC_STAT_HEIGHT]
        if (cw > 90 and ch > 55) or ch > 110:
            return True
    return False


def trim_crop_whitespace(cleaned_bgr, crop_ink, pad=12):
    """
    Trims excess top/bottom whitespace from a question crop while preserving clean padding.
    """
    h, w = crop_ink.shape
    rows_nz = np.where(np.sum(crop_ink > 0, axis=1) > 4)[0]
    if len(rows_nz) == 0:
        return cleaned_bgr, crop_ink
    top = max(0, int(rows_nz[0]) - pad)
    bot = min(h, int(rows_nz[-1]) + pad + 1)
    return cleaned_bgr[top:bot, :], crop_ink[top:bot, :]


def segment_pdf(pdf_path, output_dir, expected_count=50):
    os.makedirs(output_dir, exist_ok=True)
    doc = pymupdf.open(pdf_path)
    total_pages = len(doc)

    # Render at 200 DPI (zoom = 200 / 72 ≈ 2.78) — crisp Sinhala text & math fractions!
    zoom = 200.0 / 72.0
    mat = pymupdf.Matrix(zoom, zoom)

    all_crops = []
    skipped_pages = []
    q_counter = 0

    for page_idx in range(total_pages):
        page = doc.load_page(page_idx)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)

        cleaned_bgr, ink = clean_watermark_and_binarize(rgb)
        x1, y1, x2, y2, has_box = detect_exam_frame(ink, page_idx)

        if is_promo_or_non_question_page(rgb, ink, has_box, page_idx, total_pages):
            skipped_pages.append(page_idx + 1)
            continue

        anchors = find_question_anchors_on_page(ink, x1, y1, x2, y2, page_idx)
        if not anchors:
            skipped_pages.append(page_idx + 1)
            continue

        # Save each question crop cleanly from its anchor to the next anchor (or y2)
        for idx, anchor in enumerate(anchors):
            q_counter += 1
            prev_limit = anchors[idx - 1]['y_end_num'] + 20 if idx > 0 else y1
            crop_top = max(prev_limit, anchor['y'] - 22)
            if idx + 1 < len(anchors):
                crop_bottom = max(crop_top + 40, anchors[idx + 1]['y'] - 10)
            else:
                crop_bottom = y2

            crop_bgr = cleaned_bgr[crop_top:crop_bottom, x1:x2]
            crop_ink = ink[crop_top:crop_bottom, x1:x2]

            # On last question of last question page, trim "* * *" bottom marker if separated by big gap
            crop_bgr, crop_ink = trim_crop_whitespace(crop_bgr, crop_ink, pad=14)
            ch, cw = crop_bgr.shape[:2]
            if ch < 35 or cw < 150:
                q_counter -= 1
                continue

            has_diagram = detect_has_diagram(crop_ink)
            filename = f"q{q_counter:02d}.png"
            out_path = os.path.join(output_dir, filename)
            cv2.imwrite(out_path, crop_bgr, [cv2.IMWRITE_PNG_COMPRESSION, 6])

            # Also save a small high-contrast stem strip (top 40% or 140px) if needed,
            # or full crop is directly OCR-ready.
            all_crops.append({
                'question_number': q_counter,
                'page': page_idx + 1,
                'filename': filename,
                'width': int(cw),
                'height': int(ch),
                'has_diagram': bool(has_diagram),
                'bbox': [int(x1), int(crop_top), int(x2), int(crop_bottom)],
                'page_bbox_1000': [
                    round((crop_top / float(pix.height)) * 1000.0, 2),
                    round((x1 / float(pix.width)) * 1000.0, 2),
                    round((crop_bottom / float(pix.height)) * 1000.0, 2),
                    round((x2 / float(pix.width)) * 1000.0, 2)
                ]
            })

    doc.close()

    return {
        'success': True,
        'total_pages': total_pages,
        'skipped_pages': skipped_pages,
        'detected_questions': len(all_crops),
        'expected_count': expected_count,
        'crops': all_crops
    }


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print(json.dumps({'success': False, 'error': 'Usage: pdfMcqVisualSegmenter.py <pdf_path> <output_dir> [expected_count]'}))
        sys.exit(1)

    pdf_path_arg = sys.argv[1]
    out_dir_arg = sys.argv[2]
    expected_arg = int(sys.argv[3]) if len(sys.argv) > 3 else 50

    try:
        result = segment_pdf(pdf_path_arg, out_dir_arg, expected_arg)
        print(json.dumps(result))
    except Exception as exc:
        print(json.dumps({'success': False, 'error': str(exc)}))
        sys.exit(1)
