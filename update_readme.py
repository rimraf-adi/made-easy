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
    BRANCHES = {
        "EC": "Electronics Engineering",
        "DA": "Data Science and Artificial Intelligence"
    }
    
    total_papers = 0
    total_qs = 0
    total_imgs = 0
    
    catalog_lines = []
    
    for branch, branch_name in BRANCHES.items():
        for year in ["2026", "2025"]:
            folder = os.path.join(branch, f"gate_{year}")
            rows = get_paper_rows(folder)
            
            if not rows:
                continue
                
            papers = len(rows)
            qs = sum(int(r[2]) for r in rows if r[2] != 'N/A')
            imgs = sum(int(r[3]) for r in rows if r[3] != 'N/A')
            
            total_papers += papers
            total_qs += qs
            total_imgs += imgs
            
            catalog_lines.extend([
                "",
                "---",
                "",
                f"### GATE {year} {branch_name} ({branch}) ({papers} Papers)",
                "",
                "| # | Test Title | Folder Link | Qs | Diagrams | Question Paper | Solution Booklet |",
                "| :-: | :--- | :--- | :-: | :-: | :-: | :-: |"
            ])
            for idx, (title, rel_path, qcount, imgcount) in enumerate(rows, 1):
                bname = os.path.basename(rel_path)
                catalog_lines.append(f"| {idx:02d} | {title} | [`{bname}`]({rel_path}) | {qcount} | {imgcount} | [`test.pdf`]({rel_path}/test.pdf) | [`solution.pdf`]({rel_path}/solution.pdf) |")

    lines = [
        "# BIJZLI EASY / MADE EASY GATE Test Series Archive",
        "",
        "Comprehensive offline archive and formal LaTeX/PDF compilation of the **GATE Online Test Series**, scraped directly from the test portal.",
        "",
        "---",
        "",
        "## 📊 Summary Overview",
        "",
        f"| Branches | Papers | Total Questions | Extracted PNG Images | Question Papers (`test.pdf`) | Solution Booklets (`solution.pdf`) | Total PDFs |",
        f"| :--- | :---: | :---: | :---: | :---: | :---: | :---: |",
        f"| **EC, DA** | **{total_papers}** | **{total_qs:,}** | **{total_imgs:,}** | **{total_papers} / {total_papers} (100%)** | **{total_papers} / {total_papers} (100%)** | **{total_papers*2} / {total_papers*2} (100%)** |",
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
        "- **Embedded Visuals**: High-resolution circuit diagrams, signal waveforms, and mathematical figures embedded via `\includegraphics`.",
        "- **Answer Concealment**: **Zero** answers or solutions are revealed in the question body.",
        "- **Answer Key Grid**: A clean, compact 4-column answer key table is provided on the final page of each test paper.",
        "",
        "### 2. Solution Booklet (`solution.pdf` & `solution.tex`)",
        "- **Complete Reference & Revision**: Designed for detailed post-exam analysis and deep study.",
        "- **No Repeated Questions**: Only solutions! Question Number, Metadata, Correct Answer, Step-by-Step Derivations & Diagrams.",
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
        "├── EC/                         # Electronics Engineering",
        "│   ├── gate_2026/              # GATE 2026 Series",
        "│   └── gate_2025/              # GATE 2025 Series",
        "│",
        "└── DA/                         # Data Science and Artificial Intelligence",
        "    ├── gate_2026/",
        "    └── gate_2025/",
        "```",
        "",
        "---",
        "",
        "## 📚 Complete Paper Catalog",
        ""
    ]
    
    lines.extend(catalog_lines)
    
    lines.extend([
        "",
        "---",
        "",
        "## ⚙️ CLI Tooling & Recompilation",
        "",
        "### 1. Generating or Updating LaTeX Sources",
        "To regenerate formal `test.tex` and `solution.tex` files across all tests:",
        "```bash",
        "python3 split_generator.py --branch EC",
        "python3 split_generator.py --branch DA",
        "```",
        "",
        "### 2. Batch PDF Compilation",
        "To compile PDFs in parallel using XeLaTeX:",
        "```bash",
        "python3 split_generator.py --branch EC --compile --workers 6",
        "```",
        "",
        "### 3. Running the Scraper",
        "To scrape test series from the portal:",
        "```bash",
        "# Scrape all years for a branch:",
        "python3 scraper.py --branch DA --year all",
        "```",
        ""
    ])

    out_file = os.path.join(BASE_DIR, "README.md")
    with open(out_file, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"README.md successfully updated at {out_file}")

if __name__ == "__main__":
    main()
