#!/usr/bin/env python3
"""
Scraper for BIJZLI EASY / MADE EASY GATE Electronics Engineering Test Series.
Supports GATE 2026 and GATE 2025 test series.
Outputs formal black-and-white exam format:
- Question Paper (test.tex -> test.pdf) with Answer Key at the end
- Detailed Solutions (solution.tex -> solution.pdf) with step-by-step explanations
- Standalone PNG images
- Structured JSON database (test.json)
- Standalone offline HTML (test.html)
"""

import os
import sys
import re
import json
import base64
import urllib.request
import urllib.parse
import ssl
import subprocess
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from bs4 import BeautifulSoup, NavigableString, Tag
from PIL import Image
import io

BASE_URL = "https://bijzlitestseries.netlify.app/"
MANIFEST_URL = BASE_URL + "data/series-manifest.json"
BRANCH_MAP = {
    "EC": "ELECTRONICS ENGINEERING",
    "DA": "DATA SCIENCE AND ARTIFICIAL INTELLIGENCE"
}
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

ssl_ctx = ssl._create_unverified_context()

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

def clean_text_for_latex(text):
    if not text:
        return ""
    for orig, rep in UNICODE_LATEX_MAP:
        text = text.replace(orig, rep)
    return text

def node_to_latex(node, img_saver):
    if node is None:
        return ""
    if isinstance(node, NavigableString):
        return clean_text_for_latex(str(node))
    if not isinstance(node, Tag):
        return ""
    
    tag = node.name.lower()
    
    if tag == 'img':
        src = node.get('src', '')
        if src.startswith('data:image'):
            img_rel_path, is_block = img_saver(src)
            if img_rel_path:
                if is_block:
                    return f"\n\\begin{{center}}\\includegraphics[max width=0.85\\linewidth,max height=7.5cm]{{{img_rel_path}}}\\end{{center}}\n"
                else:
                    return f"\\raisebox{{-0.25\\height}}{{\\includegraphics[height=1.25em]{{{img_rel_path}}}}}"
        return ""
    
    inner = "".join(node_to_latex(child, img_saver) for child in node.children)
    
    if tag in ['b', 'strong']:
        return f"\\textbf{{{inner}}}"
    elif tag in ['i', 'em']:
        return f"\\textit{{{inner}}}"
    elif tag == 'u':
        return f"\\underline{{{inner}}}"
    elif tag == 'sup':
        return f"\\textsuperscript{{{inner}}}"
    elif tag == 'sub':
        return f"\\textsubscript{{{inner}}}"
    elif tag in ['p', 'div']:
        inner_trimmed = inner.strip()
        if not inner_trimmed:
            return "\n"
        return f"\n\n{inner_trimmed}\n\n"
    elif tag == 'br':
        return "\n\\newline\n"
    elif tag in ['ul', 'ol']:
        env = 'itemize' if tag == 'ul' else 'enumerate'
        items = "".join(node_to_latex(c, img_saver) for c in node.children if c.name == 'li')
        return f"\n\\begin{{{env}}}\n{items}\\end{{{env}}}\n"
    elif tag == 'li':
        return f"\\item {inner.strip()}\n"
    else:
        return inner

def fetch_manifest():
    req = urllib.request.Request(MANIFEST_URL, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, context=ssl_ctx) as response:
        return json.loads(response.read().decode('utf-8'))

def get_electronics_tests(manifest, target_branch_name, year="2026"):
    for branch in manifest.get('branches', []):
        if target_branch_name in branch.get('name', ''):
            for provider in branch.get('providers', []):
                for series in provider.get('series', []):
                    if year in series.get('name', ''):
                        return series.get('tests', [])
    return []

def sanitize_folder_name(name):
    clean = re.sub(r'[^\w\-_\. ]', '_', name)
    clean = re.sub(r'\s+', '_', clean)
    return clean[:80]

def process_test(test_meta, test_index, total_tests, output_dir):
    from split_generator import build_formal_test_tex, build_formal_solution_tex
    
    title = test_meta['title']
    raw_path = test_meta['path']
    num = test_meta.get('num', test_index)
    
    prefix = f"{num:02d}_"
    folder_name = prefix + sanitize_folder_name(title)
    test_dir = os.path.join(output_dir, folder_name)
    images_dir = os.path.join(test_dir, "images")
    os.makedirs(images_dir, exist_ok=True)
    
    url = BASE_URL + urllib.parse.quote(raw_path)
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, context=ssl_ctx) as response:
            html_content = response.read().decode('utf-8')
    except Exception as e:
        print(f"[{test_index}/{total_tests}] Failed to fetch {title}: {e}")
        return False
    
    soup = BeautifulSoup(html_content, 'lxml')
    qcards = soup.select('.qcard')
    
    img_counter = [0]
    extracted_images = []
    
    def save_image(data_uri):
        img_counter[0] += 1
        idx = img_counter[0]
        match = re.match(r'data:image/(\w+);base64,(.+)', data_uri, re.DOTALL)
        if not match:
            return "", True
        b64_data = match.group(2).strip()
        try:
            raw_bytes = base64.b64decode(b64_data)
            im = Image.open(io.BytesIO(raw_bytes))
            width, height = im.size
            fname = f"img_{idx:04d}.png"
            fpath = os.path.join(images_dir, fname)
            im.save(fpath, "PNG")
            extracted_images.append(fname)
            is_block = not (height <= 36 and width <= 220)
            return f"images/{fname}", is_block
        except Exception:
            return "", True

    questions_data = []
    
    for card in qcards:
        qnum = card.get('data-qnum', '')
        qtype = card.get('data-qtype', '')
        right = card.get('data-right', '1.0')
        wrong = card.get('data-wrong', '0.0')
        correct_opt = card.get('data-correct', '')
        nat_low = card.get('data-nat-low', '')
        nat_high = card.get('data-nat-high', '')
        
        tags_elem = card.select_one('.tags')
        tags_raw = tags_elem.get_text(strip=True) if tags_elem else ""
        
        qtext_elem = card.select_one('.qtext')
        qtext_tex = node_to_latex(qtext_elem, save_image).strip() if qtext_elem else ""
        qtext_raw = qtext_elem.get_text(strip=True) if qtext_elem else ""
        
        options_list = []
        opt_labels = card.select('.opts .opt')
        for opt in opt_labels:
            val = opt.get('data-opt', '')
            div = opt.find('div')
            opt_raw = div.get_text(strip=True) if div else ""
            opt_body = node_to_latex(div, save_image).strip() if div else ""
            opt_body = re.sub(r'^\\textbf\{[A-D]\.\}\s*', '', opt_body)
            options_list.append({'option': val, 'text': opt_raw, 'latex': opt_body})
        
        if qtype == 'NAT':
            if nat_low == nat_high:
                ans_str = str(nat_low)
            else:
                ans_str = f"{nat_low} to {nat_high}"
        else:
            ans_str = correct_opt
        
        sol_elem = card.select_one('details.solution')
        sol_raw = ""
        sol_tex = ""
        if sol_elem:
            sol_copy = BeautifulSoup(str(sol_elem), 'lxml').find('details')
            if sol_copy.find('summary'):
                sol_copy.find('summary').decompose()
            sol_raw = sol_copy.get_text(strip=True)
            sol_tex = node_to_latex(sol_copy, save_image).strip()
            
        questions_data.append({
            'qnum': qnum,
            'qtype': qtype,
            'marks_right': right,
            'marks_wrong': wrong,
            'tags': tags_raw,
            'question_text': qtext_raw,
            'question_latex': qtext_tex,
            'options': options_list,
            'answer': ans_str,
            'solution_text': sol_raw,
            'solution_latex': sol_tex,
        })
        
    test_json_data = {
        'num': num,
        'title': title,
        'path': raw_path,
        'question_count': len(questions_data),
        'image_count': len(extracted_images),
        'questions': questions_data
    }
    with open(os.path.join(test_dir, "test.json"), 'w', encoding='utf-8') as f:
        json.dump(test_json_data, f, indent=2, ensure_ascii=False)
        
    # Write formal test.tex
    with open(os.path.join(test_dir, "test.tex"), 'w', encoding='utf-8') as f:
        f.write(build_formal_test_tex(test_json_data))
        
    # Write formal solution.tex
    with open(os.path.join(test_dir, "solution.tex"), 'w', encoding='utf-8') as f:
        f.write(build_formal_solution_tex(test_json_data))
        
    with open(os.path.join(test_dir, "test.html"), 'w', encoding='utf-8') as f:
        f.write(html_content)
        
    print(f"[{test_index:2d}/{total_tests}] Scraped: {title} ({len(questions_data)} Qs, {len(extracted_images)} images)")
    return True

def scrape_year(year="2026", branch="EC"):
    out_dir_name = os.path.join(branch.upper(), f"gate_{year}")
    target_branch_name = BRANCH_MAP.get(branch.upper(), "ELECTRONICS ENGINEERING")
    target_dir = os.path.join(BASE_DIR, out_dir_name)
    os.makedirs(target_dir, exist_ok=True)
    
    manifest = fetch_manifest()
    tests = get_electronics_tests(manifest, target_branch_name, year=year)
    total = len(tests)
    print(f"Scraping {total} tests for GATE {year} {branch.upper()} -> {out_dir_name}/")
    
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = [executor.submit(process_test, test, idx + 1, total, target_dir) for idx, test in enumerate(tests)]
        for f in as_completed(futures):
            f.result()

def main():
    parser = argparse.ArgumentParser(description="Scrape GATE Test Series")
    parser.add_argument("--year", default="2026", help="2026, 2025, or all")
    parser.add_argument("--branch", default="EC", help="EC or DA")
    args = parser.parse_args()
    if args.year == "all":
        scrape_year("2026", args.branch)
        scrape_year("2025", args.branch)
    else:
        scrape_year(args.year, args.branch)

if __name__ == '__main__':
    main()
