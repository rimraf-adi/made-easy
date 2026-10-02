#!/usr/bin/env python3
import os
import glob
import json

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def get_paper_rows(folder):
    dirs = sorted([d for d in glob.glob(os.path.join(BASE_DIR, folder, "*")) if os.path.isdir(d)])
    rows = []
    for d in dirs:
        bname = os.path.basename(d)
        jpath = os.path.join(d, 'test.json')
        qcount = 'N/A'
        imgcount = 'N/A'
        title = bname
        if os.path.exists(jpath):
            try:
                with open(jpath, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    title = data.get('title', bname)
                    qcount = str(data.get('question_count', 0))
                    imgcount = str(data.get('image_count', 0))
            except Exception:
                pass
        rel_path = f"{folder}/{bname}"
        rows.append((title, rel_path, qcount, imgcount))
    return rows

def main():
    r26 = get_paper_rows("gate_2026_ec")
    r25 = get_paper_rows("gate_2025_ec")

    lines = [
        "# BIJZLI EASY / MADE EASY GATE Electronics Engineering Test Series",
        "",
        "Comprehensive offline archive and formal LaTeX/PDF compilation of the **GATE 2026** and **GATE 2025** Online Test Series for Electronics & Communication Engineering (EC), scraped directly from the test portal.",
        "",
        "---",
        "",
        "## 📊 Summary Overview",
        "",
        "| Test Series | Papers | Total Questions | Extracted PNG Images | Question Papers (`test.pdf`) | Solution Booklets (`solution.pdf`) | Total PDFs |",
        "| :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
        "| **GATE 2026 EC** | **50** | 1,799 | 4,643 | 50 / 50 | 50 / 50 | **100** |",
        "| **GATE 2025 EC** | **48** | 1,584 | 5,002 | 48 / 48 | 48 / 48 | **96** |",
        "| **Grand Total** | **98** | **3,383** | **9,645** | **98 / 98 (100%)** | **98 / 98 (100%)** | **196 / 196 (100%)** |",
        "",
        "---",
        "",
        "## 📑 Formal Document Design & Structure",
        "",
        "Every test has been processed into **two separate, formal documents** following standard black-and-white academic exam conventions:",
        "",
        "### 1. Question Paper (`test.pdf` & `test.tex`)",
        "- **Exam-Mock Format**: Ideal for timed mock practice under realistic test conditions.",
        "- **Formal Typography**: Clean, black-and-white, ink-friendly layout without colored cards or visual distractions.",
        "- **Question Headers**: Formal minipages displaying question number, category (`MCQ`, `MSQ`, `NAT`), marking scheme (`+1 / -0.33`, `+2 / -0.66`), and subject/topic tags.",
        "- **Embedded Visuals**: High-resolution circuit diagrams, signal waveforms, and mathematical figures embedded via `\\includegraphics`.",
        "- **Answer Concealment**: **Zero** answers or solutions are revealed in the question body.",
        "- **Answer Key Grid**: A clean, compact 4-column answer key table is provided on the final page of each test paper.",
        "",
        "### 2. Solution Booklet (`solution.pdf` & `solution.tex`)",
        "- **Complete Reference & Revision**: Designed for detailed post-exam analysis and deep study.",
        "- **Full Problem Restatement**: Complete question statement, metadata, tags, and options for self-contained reading.",
        "- **Clear Answer Line**: Formal bold correct answer indication (`Correct Answer: D` or NAT numerical value/range).",
        "- **Step-by-Step Solutions**: Detailed theoretical derivations, circuit step-by-step calculations, and annotated solution diagrams.",
        "",
        "### 3. Data & Raw Assets",
        "- **`test.json`**: Machine-readable JSON database with complete structured fields (`qnum`, `qtype`, `marks_right`, `marks_wrong`, `tags`, `question_text`, `question_latex`, `options`, `answer`, `solution_text`, `solution_latex`).",
        "- **`images/`**: Directory containing all standalone PNG images extracted from base64 encoding at native resolution.",
        "- **`test.html`**: The original standalone offline HTML file.",
        "",
        "---",
        "",
        "## 📁 Repository Directory Layout",
        "",
        "```text",
        "made-easy-workbooks/",
        "├── README.md",
        "├── scraper.py                  # Full test scraper CLI (Python)",
        "├── split_generator.py          # Generates formal test.tex/solution.tex & compiles PDFs",
        "│",
        "├── gate_2026_ec/               # GATE 2026 Series (50 Papers, 100 PDFs)",
        "│   ├── manifest.json           # Series manifest metadata",
        "│   ├── 01_Advance_Level_Test-1_Full_Syllabus_GATE_2026_EC/",
        "│   │   ├── test.pdf            # Question Paper + Answer Key (Formal B&W)",
        "│   │   ├── solution.pdf        # Detailed Solution Booklet (Formal B&W)",
        "│   │   ├── test.tex            # Question Paper LaTeX source",
        "│   │   ├── solution.tex        # Solution Booklet LaTeX source",
        "│   │   ├── test.json           # Structured JSON database",
        "│   │   ├── test.html           # Standalone offline HTML",
        "│   │   └── images/             # Extracted standalone PNG diagrams & formulas",
        "│   └── ... (50 test folders)",
        "│",
        "└── gate_2025_ec/               # GATE 2025 Series (48 Papers, 96 PDFs)",
        "    ├── manifest.json",
        "    ├── 01_Advance_Level_Test-1_Full_Syllabus_GATE_2025_EC/",
        "    │   ├── test.pdf",
        "    │   ├── solution.pdf",
        "    │   ├── test.tex",
        "    │   ├── solution.tex",
        "    │   ├── test.json",
        "    │   ├── test.html",
        "    │   └── images/",
        "    └── ... (48 test folders)",
        "```",
        "",
        "---",
        "",
        "## 📚 Complete Paper Catalog",
        "",
        "### GATE 2026 Electronics Engineering (50 Papers)",
        "",
        "| # | Test Title | Folder Link | Qs | Diagrams | Question Paper | Solution Booklet |",
        "| :-: | :--- | :--- | :-: | :-: | :-: | :-: |"
    ]

    for idx, (title, rel_path, qcount, imgcount) in enumerate(r26, 1):
        bname = os.path.basename(rel_path)
        lines.append(f"| {idx:02d} | {title} | [`{bname}`]({rel_path}) | {qcount} | {imgcount} | [`test.pdf`]({rel_path}/test.pdf) | [`solution.pdf`]({rel_path}/solution.pdf) |")

    lines.extend([
        "",
        "---",
        "",
        "### GATE 2025 Electronics Engineering (48 Papers)",
        "",
        "| # | Test Title | Folder Link | Qs | Diagrams | Question Paper | Solution Booklet |",
        "| :-: | :--- | :--- | :-: | :-: | :-: | :-: |"
    ])

    for idx, (title, rel_path, qcount, imgcount) in enumerate(r25, 1):
        bname = os.path.basename(rel_path)
        lines.append(f"| {idx:02d} | {title} | [`{bname}`]({rel_path}) | {qcount} | {imgcount} | [`test.pdf`]({rel_path}/test.pdf) | [`solution.pdf`]({rel_path}/solution.pdf) |")

    lines.extend([
        "",
        "---",
        "",
        "## ⚙️ CLI Tooling & Recompilation",
        "",
        "### 1. Generating or Updating LaTeX Sources",
        "To regenerate formal `test.tex` and `solution.tex` files across all 98 tests:",
        "```bash",
        "python3 split_generator.py",
        "```",
        "",
        "### 2. Batch PDF Compilation",
        "To compile all 196 PDFs in parallel using XeLaTeX:",
        "```bash",
        "python3 split_generator.py --compile --workers 6",
        "```",
        "",
        "### 3. Running the Scraper",
        "To scrape test series from the portal:",
        "```bash",
        "# Scrape GATE 2026 EC:",
        "python3 scraper.py --year 2026",
        "",
        "# Scrape GATE 2025 EC:",
        "python3 scraper.py --year 2025",
        "",
        "# Scrape all years:",
        "python3 scraper.py --year all",
        "```",
        ""
    ])

    out_file = os.path.join(BASE_DIR, "README.md")
    with open(out_file, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"README.md successfully updated at {out_file}")

if __name__ == "__main__":
    main()
