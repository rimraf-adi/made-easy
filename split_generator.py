#!/usr/bin/env python3
"""
Formal generator for separate Question Paper (test.pdf) and Solution Booklet (solution.pdf).
- test.pdf: ONLY Questions, Options, Diagrams, and Answer Key on the last page. No solutions.
- solution.pdf: ONLY Solutions (Question Number, Metadata, Correct Answer, Step-by-Step Derivations & Diagrams). No repeated question text.
"""

import os
import sys
import glob
import json
import re
import subprocess
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

UNICODE_LATEX_MAP = [
    ('\\', r'\textbackslash{}'),
    ('&', r'\&'),
    ('%', r'\%'),
    ('$', r'\$'),
    ('#', r'\#'),
    ('_', r'\_'),
    ('{', r'\{'),
    ('}', r'\}'),
    ('~', r'\textasciitilde{}'),
    ('^', r'\textasciicircum{}'),
    ('α', r'$\alpha$'), ('β', r'$\beta$'), ('γ', r'$\gamma$'), ('δ', r'$\delta$'),
    ('ε', r'$\epsilon$'), ('ϵ', r'$\epsilon$'), ('ζ', r'$\zeta$'), ('η', r'$\eta$'),
    ('θ', r'$\theta$'), ('ι', r'$\iota$'), ('κ', r'$\kappa$'), ('λ', r'$\lambda$'),
    ('μ', r'$\mu$'), ('ν', r'$\nu$'), ('ξ', r'$\xi$'), ('π', r'$\pi$'),
    ('ρ', r'$\rho$'), ('σ', r'$\sigma$'), ('τ', r'$\tau$'), ('υ', r'$\upsilon$'),
    ('ϕ', r'$\phi$'), ('φ', r'$\phi$'), ('χ', r'$\chi$'), ('ψ', r'$\psi$'),
    ('ω', r'$\omega$'),
    ('Γ', r'$\Gamma$'), ('Δ', r'$\Delta$'), ('Θ', r'$\Theta$'), ('Λ', r'$\Lambda$'),
    ('Ξ', r'$\Xi$'), ('Π', r'$\Pi$'), ('Σ', r'$\Sigma$'), ('Υ', r'$\Upsilon$'),
    ('Φ', r'$\Phi$'), ('Ψ', r'$\Psi$'), ('Ω', r'$\Omega$'),
    ('⊗', r'$\otimes$'), ('⊕', r'$\oplus$'), ('⊙', r'$\odot$'), ('∈', r'$\in$'),
    ('∉', r'$\notin$'), ('⊂', r'$\subset$'), ('⊆', r'$\subseteq$'), ('∪', r'$\cup$'),
    ('∩', r'$\cap$'), ('⋅', r'$\cdot$'), ('×', r'$\times$'), ('÷', r'$\div$'),
    ('±', r'$\pm$'), ('∓', r'$\mp$'), ('≤', r'$\le$'), ('≥', r'$\ge$'),
    ('≠', r'$\ne$'), ('≈', r'$\approx$'), ('≡', r'$\equiv$'), ('∝', r'$\propto$'),
    ('∞', r'$\infty$'), ('√', r'$\surd$'), ('°', r'$^\circ$'), ('∠', r'$\angle$'),
    ('∇', r'$\nabla$'), ('∂', r'$\partial$'), ('∫', r'$\int$'), ('∑', r'$\sum$'),
    ('∏', r'$\prod$'), ('→', r'$\to$'), ('←', r'$\leftarrow$'), ('↔', r'$\leftrightarrow$'),
    ('⇒', r'$\implies$'), ('⇐', r'$\impliedby$'), ('⇔', r'$\iff$'), ('•', r'$\bullet$'),
    ('–', '--'), ('—', '---'), ('“', "``"), ('”', "''"), ('‘', "`"), ('’', "'"),
    ('…', r'\dots'), ('\xa0', ' '), ('\u200b', ''), ('\u200e', ''), ('\u200f', '')
]

def clean_latex(text):
    if not text:
        return ""
    for orig, rep in UNICODE_LATEX_MAP:
        text = text.replace(orig, rep)
    return text

def build_formal_test_tex(data, branch_full_name="Electronics Engineering (EC)"):
    title = data.get('title', 'GATE Test')
    safe_title = clean_latex(title)
    questions = data.get('questions', [])
    
    q_blocks = []
    ans_key_rows = []
    
    for q in questions:
        qnum = q.get('qnum', '')
        qtype = q.get('qtype', '')
        right = q.get('marks_right', '1.0')
        wrong = q.get('marks_wrong', '0.0')
        tags = clean_latex(q.get('tags', ''))
        q_latex = q.get('question_latex', '')
        opts = q.get('options', [])
        ans = q.get('answer', '')
        ans_key_rows.append((qnum, qtype, ans))
        
        block = f"""
\\noindent\\begin{{minipage}}{{\\linewidth}}
\\textbf{{Q.{qnum}}} \\hfill \\textbf{{[{qtype} $\\vert$ +{right}, -{wrong}]}} \\\\
\\textit{{\\small {tags}}}
\\vspace{{0.3em}}
\\end{{minipage}}

\\noindent
{q_latex}
"""
        if opts:
            block += "\n\\begin{enumerate}[label=(\\Alph*),leftmargin=2.2em,itemsep=0.2em,topsep=0.3em]\n"
            for opt in opts:
                letter = opt.get('option', '')
                latex_body = opt.get('latex', '')
                block += f"\\item {latex_body}\n"
            block += "\\end{enumerate}\n"
        elif qtype == 'NAT':
            block += """
\\vspace{0.4em}
\\noindent\\textbf{[ NAT: Numerical Answer ]}
"""
            
        block += """
\\vspace{0.8em}
\\noindent\\rule{\\linewidth}{0.2pt}
\\vspace{0.8em}
"""
        q_blocks.append(block)
        
    ans_cells = []
    for qnum, qtype, ans in ans_key_rows:
        ans_clean = clean_latex(ans)
        ans_cells.append(f"\\textbf{{Q{qnum}}} & {qtype} & \\textbf{{{ans_clean}}}")
        
    num_per_col = (len(ans_cells) + 3) // 4
    col1 = ans_cells[0:num_per_col]
    col2 = ans_cells[num_per_col:2*num_per_col]
    col3 = ans_cells[2*num_per_col:3*num_per_col]
    col4 = ans_cells[3*num_per_col:]
    
    max_rows = max(len(col1), len(col2), len(col3), len(col4))
    table_rows = []
    for r in range(max_rows):
        c1 = col1[r] if r < len(col1) else " & & "
        c2 = col2[r] if r < len(col2) else " & & "
        c3 = col3[r] if r < len(col3) else " & & "
        c4 = col4[r] if r < len(col4) else " & & "
        table_rows.append(f"{c1} & \\quad & {c2} & \\quad & {c3} & \\quad & {c4} \\\\")
        
    ans_key_table = """
\\begin{center}
\\small
\\begin{tabular}{l c l @{\\hskip 14pt} c @{\\hskip 14pt} l c l @{\\hskip 14pt} c @{\\hskip 14pt} l c l @{\\hskip 14pt} c @{\\hskip 14pt} l c l}
\\hline
\\textbf{Q} & \\textbf{Type} & \\textbf{Ans} & & \\textbf{Q} & \\textbf{Type} & \\textbf{Ans} & & \\textbf{Q} & \\textbf{Type} & \\textbf{Ans} & & \\textbf{Q} & \\textbf{Type} & \\textbf{Ans} \\\\
\\hline
""" + "\n".join(table_rows) + """
\\hline
\\end{tabular}
\\end{center}
"""

    tex_content = r"""\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[margin=0.8in,top=0.9in,bottom=0.9in]{geometry}
\usepackage{amsmath,amssymb,amsfonts}
\usepackage{graphicx}
\usepackage[export]{adjustbox}
\usepackage{enumitem}
\usepackage{hyperref}
\usepackage{microtype}
\usepackage{fancyhdr}

\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{\small\textbf{GATE Online Test Series}}
\fancyhead[R]{\small """ + safe_title + r"""}
\fancyfoot[C]{\thepage}
\renewcommand{\headrulewidth}{0.4pt}
\renewcommand{\footrulewidth}{0.4pt}

\begin{document}

\begin{center}
  {\Large\bfseries GATE """ + branch_full_name + r"""}\\[0.3em]
  {\large\bfseries """ + safe_title + r"""}\\[0.4em]
  {\normalsize\bfseries QUESTION PAPER}\\[0.6em]
  \rule{\linewidth}{1pt}
\end{center}

\vspace{0.2em}
\noindent\textbf{Instructions:}
\begin{itemize}[leftmargin=1.5em,itemsep=0.1em,topsep=0.2em]
  \item Total Questions: """ + str(len(questions)) + r"""
  \item Questions 1 through """ + str(len(questions)) + r""" are arranged in exam sequence.
  \item Complete Answer Key is attached at the end of this document.
\end{itemize}

\vspace{0.4em}
\noindent\rule{\linewidth}{0.6pt}
\vspace{1em}

""" + "\n".join(q_blocks) + r"""

\newpage
\begin{center}
  {\Large\bfseries Answer Key}\\[0.2em]
  {\normalsize """ + safe_title + r"""}\\[0.4em]
  \rule{\linewidth}{0.8pt}
\end{center}
\vspace{1em}

""" + ans_key_table + r"""

\end{document}
"""
    return tex_content

def build_formal_solution_tex(data, branch_full_name="Electronics Engineering (EC)"):
    """
    Builds the Solution Booklet.
    Contains ONLY solutions (Question Number, Type/Marks, Correct Answer, and Step-by-Step Explanation).
    Does NOT repeat question text or options, so the solution is not placed after the question.
    """
    title = data.get('title', 'GATE Test')
    safe_title = clean_latex(title)
    questions = data.get('questions', [])
    
    sol_blocks = []
    for q in questions:
        qnum = q.get('qnum', '')
        qtype = q.get('qtype', '')
        right = q.get('marks_right', '1.0')
        wrong = q.get('marks_wrong', '0.0')
        tags = clean_latex(q.get('tags', ''))
        ans = clean_latex(q.get('answer', ''))
        sol_latex = q.get('solution_latex', '')
        
        block = f"""
\\noindent\\begin{{minipage}}{{\\linewidth}}
\\textbf{{Q.{qnum}}} \\hfill \\textbf{{[{qtype} $\\vert$ +{right}, -{wrong}]}} \\\\
\\textit{{\\small {tags}}}
\\end{{minipage}}

\\vspace{{0.3em}}
\\noindent\\textbf{{Correct Answer:}} \\textbf{{{ans}}}

\\vspace{{0.3em}}
\\noindent\\textbf{{Solution:}} \\\\
{sol_latex}

\\vspace{{0.8em}}
\\noindent\\rule{{\\linewidth}}{{0.4pt}}
\\vspace{{0.8em}}
"""
        sol_blocks.append(block)
        
    tex_content = r"""\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[margin=0.8in,top=0.9in,bottom=0.9in]{geometry}
\usepackage{amsmath,amssymb,amsfonts}
\usepackage{graphicx}
\usepackage[export]{adjustbox}
\usepackage{enumitem}
\usepackage{hyperref}
\usepackage{microtype}
\usepackage{fancyhdr}

\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{\small\textbf{GATE Solutions}}
\fancyhead[R]{\small """ + safe_title + r"""}
\fancyfoot[C]{\thepage}
\renewcommand{\headrulewidth}{0.4pt}
\renewcommand{\footrulewidth}{0.4pt}

\begin{document}

\begin{center}
  {\Large\bfseries GATE """ + branch_full_name + r"""}\\[0.3em]
  {\large\bfseries """ + safe_title + r"""}\\[0.4em]
  {\normalsize\bfseries DETAILED SOLUTIONS}\\[0.6em]
  \rule{\linewidth}{1pt}
\end{center}

\vspace{0.4em}
\noindent\rule{\linewidth}{0.6pt}
\vspace{1em}

""" + "\n".join(sol_blocks) + r"""

\end{document}
"""
    return tex_content

def process_folder(folder_path, branch_full_name="Electronics Engineering (EC)"):
    json_path = os.path.join(folder_path, "test.json")
    if not os.path.exists(json_path):
        return folder_path, False, "test.json missing"
    
    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
        
    # Write test.tex (Questions only)
    test_tex = build_formal_test_tex(data, branch_full_name)
    with open(os.path.join(folder_path, "test.tex"), 'w', encoding='utf-8') as f:
        f.write(test_tex)
        
    # Write solution.tex (Solutions only)
    sol_tex = build_formal_solution_tex(data, branch_full_name)
    with open(os.path.join(folder_path, "solution.tex"), 'w', encoding='utf-8') as f:
        f.write(sol_tex)
        
    return folder_path, True, "Generated test.tex and solution.tex"

def compile_tex_file(folder_path, tex_name):
    pdf_name = tex_name.replace(".tex", ".pdf")
    tex_path = os.path.join(folder_path, tex_name)
    pdf_path = os.path.join(folder_path, pdf_name)
    
    cmd = ['/Library/TeX/texbin/xelatex', '-interaction=nonstopmode', tex_name]
    try:
        res = subprocess.run(cmd, cwd=folder_path, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        if os.path.exists(pdf_path) and os.path.getsize(pdf_path) > 0:
            return folder_path, tex_name, True
        else:
            return folder_path, tex_name, False
    except Exception:
        return folder_path, tex_name, False

def main():
    parser = argparse.ArgumentParser(description="Generate formal test.pdf and solution.pdf")
    parser.add_argument("--compile", action="store_true", help="Compile LaTeX files to PDF")
    parser.add_argument("--workers", type=int, default=6, help="Worker count")
    parser.add_argument("--branch", default="EC", help="EC or DA")
    args = parser.parse_args()
    
    BRANCH_TITLES = {
        "EC": "Electronics Engineering (EC)",
        "DA": "Data Science and Artificial Intelligence (DA)"
    }
    branch_lower = args.branch.lower()
    branch_full = BRANCH_TITLES.get(args.branch.upper(), f"{args.branch.upper()}")
    
    all_folders = []
    branch_upper = args.branch.upper()
    for ydir in [os.path.join(branch_upper, "gate_2026"), os.path.join(branch_upper, "gate_2025")]:
        target_dir = os.path.join(BASE_DIR, ydir)
        folders = [d for d in sorted(glob.glob(os.path.join(target_dir, "*"))) if os.path.isdir(d)]
        all_folders.extend(folders)
        
    print(f"Generating separate formal test.tex and solution.tex for {len(all_folders)} tests...")
    for f in all_folders:
        process_folder(f, branch_full)
    print("All formal test.tex and solution.tex files generated!")
    
    if args.compile:
        tasks = []
        for f in all_folders:
            tasks.append((f, "test.tex"))
            tasks.append((f, "solution.tex"))
            
        total = len(tasks)
        print(f"\nCompiling {total} PDFs with {args.workers} workers...")
        success = 0
        with ThreadPoolExecutor(max_workers=args.workers) as executor:
            futures = {executor.submit(compile_tex_file, f, tex): (f, tex) for f, tex in tasks}
            for i, fut in enumerate(as_completed(futures), 1):
                folder, tex, ok = fut.result()
                bname = os.path.basename(folder)
                status = "[OK]" if ok else "[FAIL]"
                if ok: success += 1
                pdf_target = tex.replace(".tex", ".pdf")
                print(f"[{i:3d}/{total}] {status} {bname}/{pdf_target}")
                
        print(f"\nFinished: {success}/{total} PDFs compiled successfully!")

if __name__ == '__main__':
    main()
