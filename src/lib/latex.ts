import katex from "katex";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const UNICODE_SYMBOLS: Record<string, string> = {
  "\\bullet": "•",
  "\\to": "→",
  "\\times": "×",
  "\\le": "≤",
  "\\ge": "≥",
  "\\ne": "≠",
  "\\pm": "±",
  "\\circ": "°",
  "\\infty": "∞",
  "\\div": "÷",
  "\\cdot": "·",
  "\\in": "∈",
  "\\cap": "∩",
  "\\cup": "∪",
  "\\subset": "⊂",
  "\\alpha": "α",
  "\\beta": "β",
  "\\theta": "θ",
  "\\mu": "μ",
  "\\sigma": "σ",
  "\\Delta": "Δ",
  "\\Omega": "Ω",
  "\\Sigma": "Σ",
  "\\omega": "ω",
  "\\textasciitilde": "~",
};

export function renderLatexToHtml(raw: string, testId: string): string {
  if (!raw) return "";

  const tokens: string[] = [];
  const pushToken = (html: string) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000TOK${idx}\u0000`;
  };

  let text = raw;

  // 1. Inline raisebox images
  text = text.replace(
    /\\raisebox\{[^}]*\}\{\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}\}/g,
    (_, imgPath: string) => {
      const cleanPath = imgPath.replace(/^\/+/, "");
      return pushToken(
        `<img src="/api/images/${testId}/${cleanPath}" alt="math" class="inline-math-img" loading="lazy" />`
      );
    }
  );

  // 2. Centered block images
  text = text.replace(
    /\\begin\{center\}\s*\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}\s*\\end\{center\}/g,
    (_, imgPath: string) => {
      const cleanPath = imgPath.replace(/^\/+/, "");
      return pushToken(
        `<div class="block-img-wrap"><img src="/api/images/${testId}/${cleanPath}" alt="diagram" class="block-img" loading="lazy" /></div>`
      );
    }
  );

  // 3. Standalone includegraphics
  text = text.replace(
    /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g,
    (_, imgPath: string) => {
      const cleanPath = imgPath.replace(/^\/+/, "");
      return pushToken(
        `<div class="block-img-wrap"><img src="/api/images/${testId}/${cleanPath}" alt="figure" class="block-img" loading="lazy" /></div>`
      );
    }
  );

  // 4. Display math $$...$$ and \[...\]
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, math: string) => {
    try {
      return pushToken(
        `<div class="katex-display-wrap">${katex.renderToString(math.trim(), {
          displayMode: true,
          throwOnError: false,
        })}</div>`
      );
    } catch {
      return pushToken(`<code>${escapeHtml(math)}</code>`);
    }
  });

  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_, math: string) => {
    try {
      return pushToken(
        `<div class="katex-display-wrap">${katex.renderToString(math.trim(), {
          displayMode: true,
          throwOnError: false,
        })}</div>`
      );
    } catch {
      return pushToken(`<code>${escapeHtml(math)}</code>`);
    }
  });

  // 5. Inline math $...$ and \(...\)
  text = text.replace(/\$([^$\n]+?)\$/g, (_, math: string) => {
    try {
      return pushToken(
        katex.renderToString(math.trim(), {
          displayMode: false,
          throwOnError: false,
        })
      );
    } catch {
      return pushToken(`<code>${escapeHtml(math)}</code>`);
    }
  });

  text = text.replace(/\\\(([\s\S]+?)\\\)/g, (_, math: string) => {
    try {
      return pushToken(
        katex.renderToString(math.trim(), {
          displayMode: false,
          throwOnError: false,
        })
      );
    } catch {
      return pushToken(`<code>${escapeHtml(math)}</code>`);
    }
  });

  // Escape remaining HTML safely
  text = escapeHtml(text);

  // 6. Text-mode LaTeX formatting (handle nested braces iteratively)
  for (let i = 0; i < 3; i++) {
    text = text.replace(/\\textit\{([^{}]*)\}/g, "<em>$1</em>");
    text = text.replace(/\\textbf\{([^{}]*)\}/g, "<strong>$1</strong>");
    text = text.replace(/\\underline\{([^{}]*)\}/g, "<u>$1</u>");
    text = text.replace(/\\textsubscript\{([^{}]*)\}/g, "<sub>$1</sub>");
    text = text.replace(/\\textsuperscript\{([^{}]*)\}/g, "<sup>$1</sup>");
  }

  // 7. Escaped characters and line breaks
  text = text.replace(/\\newline/g, "<br />");
  text = text.replace(/\\\\/g, "<br />");
  text = text.replace(/\\_/g, "_");
  text = text.replace(/\\%/g, "%");
  text = text.replace(/\\&amp;/g, "&amp;");
  text = text.replace(/\\\$/g, "$");
  text = text.replace(/\\#/g, "#");
  text = text.replace(/--/g, "&ndash;");

  // 8. Standalone math/symbol macros in text mode
  for (const [macro, sym] of Object.entries(UNICODE_SYMBOLS)) {
    const escapedMacro = macro.replace(/\\/g, "\\\\");
    text = text.replace(new RegExp(`${escapedMacro}(?![a-zA-Z])`, "g"), sym);
  }

  // Convert remaining newlines to <br /> cleanly (collapsing excessive blank lines)
  text = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/\n/g, "<br />");

  // Restore tokens
  text = text.replace(/\u0000TOK(\d+)\u0000/g, (_, idxStr: string) => {
    return tokens[Number(idxStr)] ?? "";
  });

  return text;
}
