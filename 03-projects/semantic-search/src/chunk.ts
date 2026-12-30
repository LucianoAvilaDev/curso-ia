import { searchConfig } from "./configs/index.js";
import type { Chunk } from "./schemas.js";

const MAX_CHARS = searchConfig.chunk.maxChars;
const OVERLAP_CHARS = searchConfig.chunk.overlapChars;

export function chunkMarkdown(markdown: string): Chunk[] {
  const sections = splitByTitle(markdown);
  const chunks: Chunk[] = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const paragraphs = section.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    let current = "";

    const pushChunk = (text: string) => {
      const content = text.trim();
      if (!content) return;
      const prefix = section.title ? `${section.title}\n\n` : "";
      chunks.push({
        title: section.title,
        chunkIndex: chunkIndex++,
        content: prefix + content,
      });
    };

    for (const paragraph of paragraphs) {
      if (paragraph.length > MAX_CHARS) {
        if (current.trim()) {
          pushChunk(current);
          current = "";
        }
        for (const piece of splitLongText(paragraph)) {
          pushChunk(piece);
        }
        continue;
      }

      if ((current + "\n\n" + paragraph).length > MAX_CHARS && current.trim()) {
        pushChunk(current);
        current = current.slice(-OVERLAP_CHARS);
      }

      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }

    if (current.trim()) {
      pushChunk(current);
    }
  }

  return chunks;
}

function splitByTitle(
  markdown: string,
): { title: string | null; body: string }[] {
  const lines = markdown.split("\n");
  const sections: { title: string | null; body: string }[] = [];
  let title: string | null = null;
  let bodyLines: string[] = [];

  const push = () => {
    const body = bodyLines.join("\n").trim();
    if (body || title) sections.push({ title, body });
  };

  for (const line of lines) {
    const match = line.match(/^#{1,3}\s+(.+)/);
    if (match) {
      push();
      title = match[1].trim();
      bodyLines = [];
    } else {
      bodyLines.push(line);
    }
  }
  push();

  return sections;
}

function splitLongText(text: string): string[] {
  const pieces: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + MAX_CHARS, text.length);
    pieces.push(text.slice(start, end));
    if (end === text.length) break;
    start = end - OVERLAP_CHARS;
  }

  return pieces;
}
