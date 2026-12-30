#!/usr/bin/env python3
"""
Exact PDF Diagram & Graph-Option Bounding Box Cropper (250 DPI, Watermark-Cleaned)
---------------------------------------------------------------------------------
Given a PDF file and a JSON manifest of Vision-detected normalized bounding boxes
[ymin, xmin, ymax, xmax] in 0..1000 page coordinates PLUS each question's exact
page frame bounds (from pdfMcqVisualSegmenter.py):

1. Clamps every box strictly INSIDE the page's inner exam border AND that specific
   question's vertical [q_ymin, q_ymax] window (prevents bleeding into neighboring
   questions like Q10 text above Q11, or grabbing the black outer page border!).
2. Removes light-blue/colored site watermarks while preserving crisp black lines
   and neutral-gray conductor shading (like Q37 shells).
3. Strips any leftover border line fragments along the crop edges.
4. For stem diagrams, applies OpenCV morphological cluster isolation to keep the
   diagram graphic + its attached labels (e.g. '1 kg', 'a, 2a, 3a, 4a') while
   pruning detached stray Sinhala/English question text lines separated by whitespace!

Usage:
  python cropDiagramBoxes.py <pdf_path> <manifest_json_path> <output_dir>
"""

import json
import os
import sys
import pymupdf
import cv2
import numpy as np


def clean_exam_page(rgb_img):
    """
    Removes light-blue / colored promotional watermarks (e.g. AlevelApi overlay)
    while keeping crisp black ink AND neutral-gray conductor shading (like Q37 shells!).
    """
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


def detect_page_inner_frame_1000(cleaned_bgr):
    """
    Finds the page's inner black border box in normalized 0..1000 coordinates
    so cropped diagrams NEVER include the outer vertical/horizontal page border!
    """
    h, w = cleaned_bgr.shape[:2]
    gray = cv2.cvtColor(cleaned_bgr, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 185, 255, cv2.THRESH_BINARY_INV)

    x1, y1, x2, y2 = int(w * 0.04), int(h * 0.04), int(w * 0.96), int(h * 0.94)

    col_sums = np.sum(ink > 0, axis=0) / float(h)
    left_c = np.where(col_sums[int(w * 0.03):int(w * 0.12)] > 0.55)[0]
    right_c = np.where(col_sums[int(w * 0.88):int(w * 0.97)] > 0.55)[0]
    if len(left_c) > 0:
        x1 = int(w * 0.03) + int(left_c[-1]) + 8
    if len(right_c) > 0:
        x2 = int(w * 0.88) + int(right_c[0]) - 8

    row_sums = np.sum(ink[:, x1:x2] > 0, axis=1) / float(max(1, x2 - x1))
    top_c = np.where(row_sums[int(h * 0.03):int(h * 0.12)] > 0.60)[0]
    bot_c = np.where(row_sums[int(h * 0.85):int(h * 0.97)] > 0.60)[0]
    if len(top_c) > 0:
        y1 = int(h * 0.03) + int(top_c[-1]) + 8
    if len(bot_c) > 0:
        y2 = int(h * 0.85) + int(bot_c[0]) - 8

    return [
        (y1 / float(h)) * 1000.0,
        (x1 / float(w)) * 1000.0,
        (y2 / float(h)) * 1000.0,
        (x2 / float(w)) * 1000.0,
    ]


def strip_edge_border_lines(crop_bgr):
    """
    Whitens any accidental vertical or horizontal page-border line sitting within
    10px of the crop's outer edges (spanning >= 80% of that edge).
    """
    h, w = crop_bgr.shape[:2]
    if h < 30 or w < 30:
        return crop_bgr
    out = crop_bgr.copy()
    gray = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 185, 255, cv2.THRESH_BINARY_INV)

    # Check rightmost 14px and leftmost 14px for a straight vertical border line
    for col in list(range(0, min(14, w))) + list(range(max(0, w - 14), w)):
        if (np.sum(ink[:, col] > 0) / float(h)) > 0.78:
            out[:, max(0, col - 2):min(w, col + 3)] = (255, 255, 255)

    # Check top 10px and bottom 10px for a straight horizontal border line
    for row in list(range(0, min(10, h))) + list(range(max(0, h - 10), h)):
        if (np.sum(ink[row, :] > 0) / float(w)) > 0.82:
            out[max(0, row - 2):min(h, row + 3), :] = (255, 255, 255)

    return out


def isolate_primary_diagram_cluster(crop_bgr, is_stem_diagram=True):
    """
    If a Vision stem diagram box accidentally includes detached lines of Sinhala/English
    question text separated by a noticeable vertical whitespace gap (e.g. > 38px) from the
    actual figure, keep only the graphic cluster (+ its attached labels) and prune the
    detached text band!
    """
    if not is_stem_diagram:
        return crop_bgr

    h, w = crop_bgr.shape[:2]
    if h < 60 or w < 60:
        return crop_bgr

    gray = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 215, 255, cv2.THRESH_BINARY_INV)

    # Check horizontal row ink projection for clean blank separator bands (>= 34px tall)
    row_has_ink = np.sum(ink > 0, axis=1) > 2
    bands = []
    in_b = False
    b_start = 0
    gap = 0
    for r_idx, has_v in enumerate(row_has_ink):
        if has_v:
            if not in_b:
                in_b = True
                b_start = r_idx
            gap = 0
        else:
            if in_b:
                gap += 1
                if gap >= 34:
                    bands.append((b_start, r_idx - gap))
                    in_b = False
                    gap = 0
    if in_b:
        bands.append((b_start, h - 1))

    # If there are 2+ vertically separated bands (e.g. stray Q10 text at top + huge blank gap + Q11 diagram at bottom),
    # score each band by its largest connected component size (diagrams have large strokes/circles/axes; text has small glyph boxes!)
    if len(bands) >= 2:
        best_band = None
        best_score = -1.0
        for (by1, by2) in bands:
            band_ink = ink[by1:by2 + 1, :]
            bh = by2 - by1 + 1
            if bh < 14:
                continue
            num_labels, _, stats, _ = cv2.connectedComponentsWithStats(band_ink, connectivity=8)
            max_comp_span = 0
            for idx in range(1, num_labels):
                cw = stats[idx, cv2.CC_STAT_WIDTH]
                ch = stats[idx, cv2.CC_STAT_HEIGHT]
                span = max(cw, ch)
                if span > max_comp_span:
                    max_comp_span = span
            # Diagrams always contain a graphic component (line/circle/axis/curve) much larger than a text letter (>45px)
            score = max_comp_span * 3.0 + bh * 0.4
            if score > best_score:
                best_score = score
                best_band = (by1, by2)

        if best_band is not None:
            by1, by2 = best_band
            # Only prune if the kept band looks like a real graphic (max component > 45px)
            kept_ink = ink[by1:by2 + 1, :]
            num_labels, _, stats, _ = cv2.connectedComponentsWithStats(kept_ink, connectivity=8)
            max_span = max((max(stats[i, cv2.CC_STAT_WIDTH], stats[i, cv2.CC_STAT_HEIGHT]) for i in range(1, num_labels)), default=0)
            if max_span > 45:
                pad_y = 8
                crop_bgr = crop_bgr[max(0, by1 - pad_y):min(h, by2 + pad_y + 1), :]

    return crop_bgr


def clamp_box(box_1000, clamp_1000):
    ymin, xmin, ymax, xmax = box_1000
    cy1, cx1, cy2, cx2 = clamp_1000
    ny1 = max(ymin, cy1)
    nx1 = max(xmin, cx1)
    ny2 = min(ymax, cy2)
    nx2 = min(xmax, cx2)
    # Only use clamped box if it still overlaps reasonably; otherwise fall back to page-frame clamped box
    if (ny2 - ny1) >= 18 and (nx2 - nx1) >= 18:
        return [ny1, nx1, ny2, nx2]
    return box_1000


def crop_box_from_page(cleaned_bgr, box_1000, page_frame_1000, q_bounds_1000=None, is_stem_diagram=False, pad_px=4, trim_pad=8):
    if not isinstance(box_1000, (list, tuple)) or len(box_1000) != 4:
        return None
    try:
        ymin, xmin, ymax, xmax = [float(v) for v in box_1000]
    except Exception:
        return None

    if ymax <= ymin + 5 or xmax <= xmin + 5:
        return None
    if ymin < 0 or xmin < 0 or ymax > 1005 or xmax > 1005:
        return None

    # 1) Always clamp inside the page's inner black border frame!
    box = clamp_box([ymin, xmin, ymax, xmax], page_frame_1000)

    # 2) Only clamp inside q_bounds_1000 if it genuinely overlaps Vision's diagram box (>= 30% overlap)
    #    so a shifted OpenCV heuristic crop NEVER destroys or empties a valid Vision diagram box!
    if isinstance(q_bounds_1000, (list, tuple)) and len(q_bounds_1000) == 4:
        q_y1 = max(page_frame_1000[0], float(q_bounds_1000[0]) - 6.0)
        q_y2 = min(page_frame_1000[2], float(q_bounds_1000[2]) + 6.0)
        overlap_h = max(0.0, min(box[2], q_y2) - max(box[0], q_y1))
        box_h = max(1.0, box[2] - box[0])
        if (overlap_h / box_h) >= 0.35:
            q_clamp = [q_y1, page_frame_1000[1], q_y2, page_frame_1000[3]]
            box = clamp_box(box, q_clamp)

    h, w = cleaned_bgr.shape[:2]
    y1 = max(0, int(round((box[0] / 1000.0) * h)) - pad_px)
    x1 = max(0, int(round((box[1] / 1000.0) * w)) - pad_px)
    y2 = min(h, int(round((box[2] / 1000.0) * h)) + pad_px)
    x2 = min(w, int(round((box[3] / 1000.0) * w)) + pad_px)

    # Never cross outside page inner border even after pad_px
    pf_y1 = int(round((page_frame_1000[0] / 1000.0) * h))
    pf_x1 = int(round((page_frame_1000[1] / 1000.0) * w))
    pf_y2 = int(round((page_frame_1000[2] / 1000.0) * h))
    pf_x2 = int(round((page_frame_1000[3] / 1000.0) * w))
    y1, x1, y2, x2 = max(pf_y1, y1), max(pf_x1, x1), min(pf_y2, y2), min(pf_x2, x2)

    # 2) Auto-expand clipped edges (e.g. dashed ellipse in Q11 touching left edge of Vision box)
    # Walks outward column-by-column / row-by-row within question_bounds until hitting a clean
    # whitespace gap (separating the diagram from the text column) — max 180px per side!
    gray_page = cv2.cvtColor(cleaned_bgr, cv2.COLOR_BGR2GRAY)
    _, ink_page = cv2.threshold(gray_page, 210, 255, cv2.THRESH_BINARY_INV)

    q_y1_px = pf_y1
    q_y2_px = pf_y2
    if isinstance(q_bounds_1000, (list, tuple)) and len(q_bounds_1000) == 4:
        q_y1_px = max(pf_y1, int(round((float(q_bounds_1000[0]) / 1000.0) * h)) - 10)
        q_y2_px = min(pf_y2, int(round((float(q_bounds_1000[2]) / 1000.0) * h)) + 10)

    def expand_edge(cur_x1, cur_y1, cur_x2, cur_y2):
        # Expand LEFT if ink exists within 10px of cur_x1 (bridges dashed-line gaps up to 16px, stops at >=22px blank column gap)
        if is_stem_diagram:
            edge_strip = ink_page[cur_y1:cur_y2, cur_x1:min(cur_x2, cur_x1 + 14)]
            if np.sum(edge_strip > 0) >= 3:
                blank_run = 0
                best_x = cur_x1
                for cx in range(cur_x1 - 1, max(pf_x1, cur_x1 - 240), -1):
                    col_ink = int(np.sum(ink_page[cur_y1:cur_y2, cx] > 0))
                    if col_ink >= 1:
                        blank_run = 0
                        best_x = cx
                    else:
                        blank_run += 1
                        if blank_run >= 22:
                            break
                cur_x1 = max(pf_x1, best_x - 6)

            # Expand RIGHT if ink exists within 10px of cur_x2
            edge_strip_r = ink_page[cur_y1:cur_y2, max(cur_x1, cur_x2 - 14):cur_x2]
            if np.sum(edge_strip_r > 0) >= 3:
                blank_run = 0
                best_x = cur_x2
                for cx in range(cur_x2, min(pf_x2, cur_x2 + 180)):
                    col_ink = int(np.sum(ink_page[cur_y1:cur_y2, cx] > 0))
                    if col_ink >= 1:
                        blank_run = 0
                        best_x = cx
                    else:
                        blank_run += 1
                        if blank_run >= 22:
                            break
                cur_x2 = min(pf_x2, best_x + 6)

            # Expand TOP/BOTTOM slightly if ink touches top/bottom edge (within question's vertical window)
            if np.sum(ink_page[cur_y1:min(cur_y2, cur_y1 + 8), cur_x1:cur_x2] > 0) >= 3:
                blank_run = 0
                best_y = cur_y1
                for cy in range(cur_y1 - 1, max(q_y1_px, cur_y1 - 80), -1):
                    if int(np.sum(ink_page[cy, cur_x1:cur_x2] > 0)) >= 1:
                        blank_run = 0
                        best_y = cy
                    else:
                        blank_run += 1
                        if blank_run >= 16:
                            break
                cur_y1 = max(q_y1_px, best_y - 6)

            if np.sum(ink_page[max(cur_y1, cur_y2 - 8):cur_y2, cur_x1:cur_x2] > 0) >= 3:
                blank_run = 0
                best_y = cur_y2
                for cy in range(cur_y2, min(q_y2_px, cur_y2 + 80)):
                    if int(np.sum(ink_page[cy, cur_x1:cur_x2] > 0)) >= 1:
                        blank_run = 0
                        best_y = cy
                    else:
                        blank_run += 1
                        if blank_run >= 16:
                            break
                cur_y2 = min(q_y2_px, best_y + 6)

        return cur_x1, cur_y1, cur_x2, cur_y2

    x1, y1, x2, y2 = expand_edge(x1, y1, x2, y2)

    if (y2 - y1) < 20 or (x2 - x1) < 20:
        return None

    crop = cleaned_bgr[y1:y2, x1:x2]
    crop = strip_edge_border_lines(crop)
    crop = isolate_primary_diagram_cluster(crop, is_stem_diagram=is_stem_diagram)

    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 225, 255, cv2.THRESH_BINARY_INV)
    ys = np.where(np.sum(ink > 0, axis=1) > 1)[0]
    xs = np.where(np.sum(ink > 0, axis=0) > 1)[0]
    if len(ys) == 0 or len(xs) == 0:
        return None

    ch, cw = crop.shape[:2]
    ty1 = max(0, int(ys[0]) - trim_pad)
    ty2 = min(ch, int(ys[-1]) + trim_pad + 1)
    tx1 = max(0, int(xs[0]) - trim_pad)
    tx2 = min(cw, int(xs[-1]) + trim_pad + 1)
    trimmed = crop[ty1:ty2, tx1:tx2]
    if trimmed.shape[0] < 16 or trimmed.shape[1] < 16:
        return None
    return trimmed


def main():
    if len(sys.argv) < 4:
        print(json.dumps({'success': False, 'error': 'Usage: cropDiagramBoxes.py <pdf_path> <manifest_json> <out_dir>'}))
        sys.exit(1)

    pdf_path = sys.argv[1]
    manifest_path = sys.argv[2]
    out_dir = sys.argv[3]
    os.makedirs(out_dir, exist_ok=True)

    with open(manifest_path, 'r', encoding='utf-8') as f:
        manifest = json.load(f)

    items = manifest.get('items', [])
    url_prefix = manifest.get('urlPrefix', '/uploads/mcq-crops').rstrip('/')

    doc = pymupdf.open(pdf_path)
    total_pages = len(doc)
    zoom = 250.0 / 72.0
    mat = pymupdf.Matrix(zoom, zoom)

    page_cache = {}
    frame_cache = {}
    results = []

    for item in items:
        q_num = int(item.get('question_number', 0))
        page_1based = int(item.get('page', 1))
        page_idx = page_1based - 1
        if page_idx < 0 or page_idx >= total_pages:
            continue

        if page_idx not in page_cache:
            pix = doc.load_page(page_idx).get_pixmap(matrix=mat, alpha=False)
            rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3)
            cleaned_p = clean_exam_page(rgb)
            page_cache[page_idx] = cleaned_p
            frame_cache[page_idx] = detect_page_inner_frame_1000(cleaned_p)

        cleaned = page_cache[page_idx]
        page_frame = frame_cache[page_idx]
        q_bounds = item.get('question_bounds')
        out_entry = {'question_number': q_num, 'diagram_image': None, 'option_images': {}}

        d_box = item.get('diagram_box')
        if d_box:
            cropped = crop_box_from_page(
                cleaned, d_box, page_frame, q_bounds_1000=q_bounds, is_stem_diagram=True, pad_px=4, trim_pad=8
            )
            if cropped is not None:
                fname = f"q{q_num:02d}_diagram.png"
                cv2.imwrite(os.path.join(out_dir, fname), cropped, [cv2.IMWRITE_PNG_COMPRESSION, 6])
                out_entry['diagram_image'] = f"{url_prefix}/{fname}"

        opt_boxes = item.get('option_boxes') or {}
        for opt_num, o_box in opt_boxes.items():
            cropped = crop_box_from_page(
                cleaned, o_box, page_frame, q_bounds_1000=q_bounds, is_stem_diagram=False, pad_px=6, trim_pad=6
            )
            if cropped is not None:
                fname = f"q{q_num:02d}_gopt{opt_num}.png"
                cv2.imwrite(os.path.join(out_dir, fname), cropped, [cv2.IMWRITE_PNG_COMPRESSION, 6])
                out_entry['option_images'][str(opt_num)] = f"{url_prefix}/{fname}"

        results.append(out_entry)

    doc.close()
    print(json.dumps({'success': True, 'results': results}))


if __name__ == '__main__':
    main()
