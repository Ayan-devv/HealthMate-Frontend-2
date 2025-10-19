// src/lib/chunk.ts
export function chunkByChars(text: string, maxChars = 8000) {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += maxChars) {
    parts.push(text.slice(i, i + maxChars));
  }
  return parts;
}
