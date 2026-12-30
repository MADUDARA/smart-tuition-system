#!/usr/bin/env python3
"""
Splits a multi-page PDF into small N-page PDF chunks for fast parallel Vision digitization.
Usage: python splitPdfChunks.py <pdf_path> <out_dir> [pages_per_chunk]
"""
import json
import os
import sys
import pymupdf


def main():
    if len(sys.argv) < 3:
        print(json.dumps({'success': False, 'error': 'Usage: splitPdfChunks.py <pdf_path> <out_dir> [pages_per_chunk]'}))
        sys.exit(1)

    pdf_path = sys.argv[1]
    out_dir = sys.argv[2]
    chunk_size = max(1, int(sys.argv[3])) if len(sys.argv) > 3 else 2

    os.makedirs(out_dir, exist_ok=True)
    src = pymupdf.open(pdf_path)
    total = len(src)
    chunks = []

    for start in range(0, total, chunk_size):
        end = min(total - 1, start + chunk_size - 1)
        out_doc = pymupdf.open()
        out_doc.insert_pdf(src, from_page=start, to_page=end)
        chunk_file = os.path.join(out_dir, f"chunk_{start + 1:02d}_{end + 1:02d}.pdf")
        out_doc.save(chunk_file)
        out_doc.close()
        chunks.append({
            'path': chunk_file,
            'from_page': start + 1,
            'to_page': end + 1
        })

    src.close()
    print(json.dumps({'success': True, 'total_pages': total, 'chunks': chunks}))


if __name__ == '__main__':
    main()
