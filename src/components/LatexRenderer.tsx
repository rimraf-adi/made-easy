"use client";

import React, { useMemo } from "react";
import { renderLatexToHtml } from "@/lib/latex";

interface LatexRendererProps {
  content: string;
  testId: string;
  className?: string;
}

export default function LatexRenderer({ content, testId, className = "" }: LatexRendererProps) {
  const html = useMemo(() => renderLatexToHtml(content, testId), [content, testId]);

  return (
    <div
      className={`latex-content ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
