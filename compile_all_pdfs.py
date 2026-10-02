#!/usr/bin/env python3
"""
Batch compiler for all scraped LaTeX documents in a directory to PDF.
Uses xelatex with parallel ThreadPoolExecutor.
"""
import os
import sys
import glob
import subprocess
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def compile_paper(paper_dir):
    tex_path = os.path.join(paper_dir, "test.tex")
    pdf_path = os.path.join(paper_dir, "test.pdf")
    if not os.path.exists(tex_path):
        return paper_dir, False, "test.tex not found"
    
    cmd = ['/Library/TeX/texbin/xelatex', '-interaction=nonstopmode', 'test.tex']
    try:
        res = subprocess.run(cmd, cwd=paper_dir, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        if os.path.exists(pdf_path) and os.path.getsize(pdf_path) > 0:
            return paper_dir, True, "Compiled successfully"
        else:
            return paper_dir, False, f"Failed with code {res.returncode}"
    except Exception as e:
        return paper_dir, False, str(e)

def main():
    parser = argparse.ArgumentParser(description="Compile scraped papers to PDF")
    parser.add_argument("--dir", default="gate_2025_ec", help="Target folder: gate_2025_ec or gate_2026_ec")
    parser.add_argument("--workers", type=int, default=4, help="Number of concurrent workers")
    args = parser.parse_args()
    
    target_path = os.path.join(BASE_DIR, args.dir)
    dirs = sorted(glob.glob(os.path.join(target_path, "*")))
    dirs = [d for d in dirs if os.path.isdir(d) and os.path.exists(os.path.join(d, "test.tex"))]
    
    print(f"Compiling {len(dirs)} tests in {args.dir} using {args.workers} parallel workers...")
    
    success = 0
    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = {executor.submit(compile_paper, d): d for d in dirs}
        for i, fut in enumerate(as_completed(futures), 1):
            d, ok, msg = fut.result()
            bname = os.path.basename(d)
            if ok:
                success += 1
                print(f"[{i:2d}/{len(dirs)}] [OK] {bname}")
            else:
                print(f"[{i:2d}/{len(dirs)}] [FAIL] {bname}: {msg}")
                
    print(f"\nFinished {args.dir}: {success}/{len(dirs)} PDFs compiled.")

if __name__ == '__main__':
    main()
