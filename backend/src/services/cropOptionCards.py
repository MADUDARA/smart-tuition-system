#!/usr/bin/env python3
"""
Exact Stem & Option Card Cropper for Sri Lankan A/L MCQs
---------------------------------------------------------
Given a JSON manifest of cropped question PNGs and their Tesseract word
bounding boxes for option markers (1)..(5), cleanly slices:
  - qXX_stem.png  (exact question stem above the options)
  - qXX_opt1.png .. qXX_opt5.png (exact option text/math/fractions without OCR typos!)

Automatically handles:
  - 1-row 5-column options (e.g., Q1, Q2, Q3, Q4, Q8, Q16, Q19, Q20)
  - 2-column options (e.g., Q5, Q7, Q10, Q23, Q27, Q36)
  - 3-column options (e.g., Q6, Q17, Q21, Q24, Q29, Q30, Q31, Q32, Q33)
  - 1-column vertical options (e.g., Q14, Q25)
  - Interpolates 1 missing marker in regular 1-row or grid layouts (e.g., Q3 (4))
  - Detects diagram/graph-below-label options (e.g., Q15, Q48, Q50) and returns
    options_in_diagram=True so the UI renders the full diagram card cleanly.

Usage:
  python cropOptionCards.py <manifest_json_path>
"""

import json
import os
import sys
import cv2
import numpy as np


def trim_bgr(img_bgr, pad_x=8, pad_y=6):
    if img_bgr is None or img_bgr.size == 0:
        return None
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 200, 255, cv2.THRESH_BINARY_INV)
    ys = np.where(np.sum(ink > 0, axis=1) > 0)[0]
    xs = np.where(np.sum(ink > 0, axis=0) > 0)[0]
    if len(ys) == 0 or len(xs) == 0:
        return None
    h, w = img_bgr.shape[:2]
    y1 = max(0, int(ys[0]) - pad_y)
    y2 = min(h, int(ys[-1]) + pad_y + 1)
    x1 = max(0, int(xs[0]) - pad_x)
    x2 = min(w, int(xs[-1]) + pad_x + 1)
    return img_bgr[y1:y2, x1:x2]


def select_best_option_markers(markers, img_w, img_h):
    """
    From all word boxes matching (1)..(5), pick the true 5-option answer block
    located in the lower portion of the question (avoiding stray "(1)" inside
    statement lists like (A)/(B)/(C) in Q5).
    """
    if not markers:
        return {}

    # Filter out obviously oversized/tiny boxes
    valid = []
    for m in markers:
        num = int(m['num'])
        bb = m['bb']
        bw = bb['x1'] - bb['x0']
        bh = bb['y1'] - bb['y0']
        if 14 <= bw <= 75 and 14 <= bh <= 55 and bb['y0'] > 22:
            valid.append({'num': num, 'x0': bb['x0'], 'y0': bb['y0'], 'x1': bb['x1'], 'y1': bb['y1']})

    if not valid:
        return {}

    # Sort top-to-bottom, then left-to-right
    valid.sort(key=lambda m: (m['y0'] // 20, m['x0']))

    # Find candidate "(1)" markers (preferring the lowest one near the left margin x0 < 22% of width)
    ones = [m for m in valid if m['num'] == 1 and m['x0'] < img_w * 0.25]
    if not ones:
        return {}

    best_map = {}
    for one in reversed(ones):
        cand = {1: one}
        # Only consider markers at or below one['y0'] - 16
        after = [m for m in valid if m['y0'] >= one['y0'] - 16 and not (m['num'] == 1)]
        for n in [2, 3, 4, 5]:
            matches = [m for m in after if m['num'] == n]
            if not matches:
                continue
            # Prefer marker with sensible x/y progression relative to previous found marker
            prev_num = max(k for k in cand.keys() if k < n)
            prev = cand[prev_num]
            # Pick closest valid marker that is either on the same row to the right, or on a lower row
            plausible = [
                m for m in matches
                if (abs(m['y0'] - prev['y0']) <= 28 and m['x0'] > prev['x0'] + 40)
                or (m['y0'] > prev['y0'] + 18)
            ]
            if plausible:
                # Choose earliest plausible marker
                plausible.sort(key=lambda m: (m['y0'] // 20, m['x0']))
                cand[n] = plausible[0]
        if len(cand) > len(best_map):
            best_map = cand
            if len(best_map) == 5:
                break

    if len(best_map) < 3:
        return {}

    # Interpolate missing markers in a single horizontal row (e.g. Q3 where (4) wasn't recognized)
    ys = [m['y0'] for m in best_map.values()]
    is_single_row = (max(ys) - min(ys)) <= 28

    if is_single_row and len(best_map) >= 3 and len(best_map) < 5:
        avg_y0 = int(round(np.mean([m['y0'] for m in best_map.values()])))
        avg_y1 = int(round(np.mean([m['y1'] for m in best_map.values()])))
        avg_w = int(round(np.mean([m['x1'] - m['x0'] for m in best_map.values()])))
        # Linear regression of x0 vs option number (1..5)
        ks = np.array(list(best_map.keys()), dtype=np.float64)
        xs = np.array([best_map[k]['x0'] for k in best_map.keys()], dtype=np.float64)
        slope, intercept = np.polyfit(ks, xs, 1)
        for n in [1, 2, 3, 4, 5]:
            if n not in best_map:
                est_x0 = int(max(10, min(img_w - 60, round(slope * n + intercept))))
                best_map[n] = {'num': n, 'x0': est_x0, 'y0': avg_y0, 'x1': est_x0 + avg_w, 'y1': avg_y1}

    # Interpolate missing markers in a 2-row 3-column grid (e.g. Q6: row1=(1)(2)(3), row2=(4)(5))
    if not is_single_row and len(best_map) >= 3 and len(best_map) < 5:
        if 1 in best_map and 4 in best_map and 5 in best_map and abs(best_map[4]['y0'] - best_map[5]['y0']) <= 28:
            row1_y0, row1_y1 = best_map[1]['y0'], best_map[1]['y1']
            col1_x0 = best_map[1]['x0']
            col2_x0 = best_map[5]['x0']
            col_step = col2_x0 - col1_x0
            avg_w = best_map[1]['x1'] - best_map[1]['x0']
            if col_step > 150:
                if 2 not in best_map:
                    best_map[2] = {'num': 2, 'x0': col2_x0, 'y0': row1_y0, 'x1': col2_x0 + avg_w, 'y1': row1_y1}
                if 3 not in best_map and (col2_x0 + col_step) < img_w - 80:
                    c3 = col2_x0 + col_step
                    best_map[3] = {'num': 3, 'x0': c3, 'y0': row1_y0, 'x1': c3 + avg_w, 'y1': row1_y1}

    if len(best_map) != 5:
        return {}

    return best_map


def crop_question_options(item):
    img_path = item['diskPath']
    out_dir = os.path.dirname(img_path)
    q_num = int(item['question_number'])
    url_prefix = item['urlPrefix'].rstrip('/')
    markers = item.get('markers', [])

    img = cv2.imread(img_path)
    if img is None:
        return {'question_number': q_num, 'success': False}

    h, w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, ink = cv2.threshold(gray, 200, 255, cv2.THRESH_BINARY_INV)

    opt_map = select_best_option_markers(markers, w, h)
    if len(opt_map) != 5:
        return {'question_number': q_num, 'success': False}

    # Group the 5 options into horizontal rows (markers within 28px vertically belong to same row)
    rows = []
    for n in [1, 2, 3, 4, 5]:
        m = opt_map[n]
        placed = False
        for row in rows:
            if abs(m['y0'] - row[0]['y0']) <= 28:
                row.append(m)
                placed = True
                break
        if not placed:
            rows.append([m])

    rows.sort(key=lambda r: min(m['y0'] for m in r))
    for r in rows:
        r.sort(key=lambda m: m['x0'])

    # Compute top/bottom Y bounds for each row (allowing fractions like T/sqrt(2) to extend above/below the "(1)" label!)
    row_bounds = []
    for r_idx, r in enumerate(rows):
        r_y0 = min(m['y0'] for m in r)
        r_y1 = max(m['y1'] for m in r)
        # Allow up to 34px above marker for tall fractions/superscripts, clamped cleanly at midpoint to previous row or whitespace gap above row 0
        if r_idx == 0:
            # Find cleanest horizontal whitespace row above r_y0 (within 6..58px above)
            search_top = max(0, r_y0 - 56)
            search_bot = max(search_top + 1, r_y0 - 4)
            row_ink = np.sum(ink[search_top:search_bot, :] > 0, axis=1)
            # Pick the lowest nearly-blank line (closest to the option row while still above tall fraction numerators)
            blank_rel = np.where(row_ink <= 3)[0]
            if len(blank_rel) > 0:
                y_top = search_top + int(blank_rel[-1])
            else:
                y_top = max(0, r_y0 - 24)
        else:
            prev_y1 = max(m['y1'] for m in rows[r_idx - 1])
            # Find blank line between prev_y1 and r_y0
            if r_y0 > prev_y1 + 4:
                mid_ink = np.sum(ink[prev_y1:r_y0, :] > 0, axis=1)
                y_top = prev_y1 + int(np.argmin(mid_ink))
            else:
                y_top = max(0, r_y0 - 10)

        if r_idx + 1 < len(rows):
            next_y0 = min(m['y0'] for m in rows[r_idx + 1])
            if next_y0 > r_y1 + 4:
                mid_ink = np.sum(ink[r_y1:next_y0, :] > 0, axis=1)
                y_bot = r_y1 + int(np.argmin(mid_ink))
            else:
                y_bot = min(h, r_y1 + 10)
        else:
            y_bot = h

        row_bounds.append((max(0, y_top), min(h, y_bot)))

    # Slice each option (content TO THE RIGHT of the "(n)" marker, up to the next marker in the same row)
    option_crops = {}
    empty_count = 0
    for r_idx, r in enumerate(rows):
        y_top, y_bot = row_bounds[r_idx]
        for c_idx, m in enumerate(r):
            x_left = min(w - 2, m['x1'] + 4)
            if c_idx + 1 < len(r):
                x_right = max(x_left + 10, r[c_idx + 1]['x0'] - 8)
            else:
                x_right = w

            patch_ink = ink[y_top:y_bot, x_left:x_right]
            ink_px = int(np.sum(patch_ink > 0))
            if ink_px < 12:
                empty_count += 1
                continue

            patch_bgr = img[y_top:y_bot, x_left:x_right]
            trimmed = trim_bgr(patch_bgr, pad_x=10, pad_y=6)
            if trimmed is None or trimmed.shape[0] < 10 or trimmed.shape[1] < 8:
                empty_count += 1
                continue

            # Guard against huge graph/diagram accidentally swallowed inside an option cell
            if trimmed.shape[0] > 180:
                empty_count += 1
                continue

            option_crops[m['num']] = trimmed

    # If 2 or more options have no ink to the right of "(n)", this is a graph/truth-table option question (e.g. Q15, Q48, Q50)!
    if empty_count >= 2 or len(option_crops) < 5:
        return {'question_number': q_num, 'success': False, 'options_in_diagram': empty_count >= 2}

    # Save stem image (everything above row 0's y_top)
    stem_y_bot = row_bounds[0][0]
    stem_url = None
    if stem_y_bot > 25:
        stem_trimmed = trim_bgr(img[:stem_y_bot, :], pad_x=10, pad_y=8)
        if stem_trimmed is not None and stem_trimmed.shape[0] >= 18:
            stem_name = f"q{q_num:02d}_stem.png"
            cv2.imwrite(os.path.join(out_dir, stem_name), stem_trimmed, [cv2.IMWRITE_PNG_COMPRESSION, 6])
            stem_url = f"{url_prefix}/{stem_name}"

    option_urls = {}
    for n in [1, 2, 3, 4, 5]:
        opt_name = f"q{q_num:02d}_opt{n}.png"
        cv2.imwrite(os.path.join(out_dir, opt_name), option_crops[n], [cv2.IMWRITE_PNG_COMPRESSION, 6])
        option_urls[str(n)] = f"{url_prefix}/{opt_name}"

    return {
        'question_number': q_num,
        'success': True,
        'stem_image': stem_url,
        'option_images': option_urls,
        'options_in_diagram': False
    }


def main():
    if len(sys.argv) < 2:
        print(json.dumps({'success': False, 'error': 'Manifest path required'}))
        sys.exit(1)

    with open(sys.argv[1], 'r', encoding='utf-8') as f:
        items = json.load(f)

    results = [crop_question_options(item) for item in items]
    print(json.dumps({'success': True, 'results': results}))


if __name__ == '__main__':
    main()
