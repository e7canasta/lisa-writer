export function hashText(text: string): string {
  let hash = 2166136261;
  const normalized = text.replace(/\s+/g, ' ').trim().toLowerCase();

  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return `fnv1a-${(hash >>> 0).toString(16)}`;
}
