/**
 * Shared utilities for memo reference (@uid) handling.
 * Used by: remark-memo-ref, DailyLogContent, MemoRef, MemoSuggestions
 */

export const MEMO_UID_PATTERN = /[a-zA-Z0-9_-]/;

export const MEMO_UID_REGEX = /@([a-zA-Z0-9_-]+)/g;

export const MEMO_REF_REGEX = MEMO_UID_REGEX;

export const MAX_UID_LENGTH = 64;

export const MAX_SNIPPET_LENGTH = 30;

export function isUidChar(char: string): boolean {
  return MEMO_UID_PATTERN.test(char);
}

export function extractMemoUids(text: string): string[] {
  const uids: string[] = [];
  const regex = new RegExp(MEMO_UID_REGEX.source, "g");
  let match;
  while ((match = regex.exec(text)) !== null) {
    uids.push(match[1]);
  }
  return uids;
}

export function getMemoUidFromName(name: string): string {
  return name.startsWith("memos/") ? name.slice(6) : name;
}

export function formatMemoDisplayText(uid: string, snippet?: string): string {
  if (!snippet) {
    return `@${uid}`;
  }
  const trimmed = snippet.trim();
  if (trimmed.length <= MAX_SNIPPET_LENGTH) {
    return `@${trimmed}`;
  }
  return `@${trimmed.slice(0, MAX_SNIPPET_LENGTH)}...`;
}

export function parseMemoRefsFromText(text: string): Array<{ type: "text"; value: string } | { type: "memo-ref"; value: string }> {
  const segments: Array<{ type: "text"; value: string } | { type: "memo-ref"; value: string }> = [];
  const chars = [...text];
  let i = 0;

  while (i < chars.length) {
    if (chars[i] === "@" && i + 1 < chars.length && isUidChar(chars[i + 1])) {
      let j = i + 1;
      while (j < chars.length && isUidChar(chars[j])) {
        j++;
      }

      const uidContent = chars.slice(i + 1, j).join("");

      if (uidContent.length > 0 && uidContent.length <= MAX_UID_LENGTH) {
        segments.push({ type: "memo-ref", value: uidContent });
        i = j;
        continue;
      }
    }

    let j = i + 1;
    while (j < chars.length && chars[j] !== "@") {
      j++;
    }
    segments.push({ type: "text", value: chars.slice(i, j).join("") });
    i = j;
  }

  return segments;
}
