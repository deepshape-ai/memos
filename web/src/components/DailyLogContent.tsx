import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useMemosByUids } from "@/hooks/useMemoQueries";
import { cn } from "@/lib/utils";
import { extractMemoUids, formatMemoDisplayText, MEMO_REF_REGEX } from "@/utils/memo-ref";

interface DailyLogContentProps {
  content: string;
  className?: string;
}

interface ParsedLine {
  prefix: string;
  text: string;
  type: "done" | "later-done" | "dropped" | "learned" | "plain";
}

const MARKDOWN_LINK_REGEX = /\[([^\]]+)\]\(([^)]+)\)/g;
const URL_REGEX = /https?:\/\/[^\s<>(){}[\]"']+/g;

function parseLine(raw: string): ParsedLine {
  if (raw.startsWith("* ")) return { prefix: "* ", text: raw.slice(2), type: "done" };
  if (raw.startsWith("+ ")) return { prefix: "+ ", text: raw.slice(2), type: "later-done" };
  if (raw.startsWith("- ")) return { prefix: "- ", text: raw.slice(2), type: "dropped" };
  if (raw.startsWith("? ")) return { prefix: "? ", text: raw.slice(2), type: "learned" };
  return { prefix: "", text: raw, type: "plain" };
}

function linkifyText(text: string, getMemoDisplayText: (uid: string) => string, validMemoUids: Set<string>): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  let lastIndex = 0;
  let keyIndex = 0;

  type LinkInfo = { start: number; end: number; text: string; url: string; isMemo?: boolean; uid?: string };

  const markdownLinks: Array<{ start: number; end: number; text: string; url: string }> = [];
  const mdLinkRegex = new RegExp(MARKDOWN_LINK_REGEX.source, "g");
  let mdMatch;
  while ((mdMatch = mdLinkRegex.exec(text)) !== null) {
    markdownLinks.push({
      start: mdMatch.index,
      end: mdMatch.index + mdMatch[0].length,
      text: mdMatch[1],
      url: mdMatch[2],
    });
  }

  const plainUrls: Array<{ start: number; end: number; url: string }> = [];
  const urlRegex = new RegExp(URL_REGEX.source, "g");
  let urlMatch;
  while ((urlMatch = urlRegex.exec(text)) !== null) {
    const start = urlMatch.index;
    const end = start + urlMatch[0].length;
    const insideMarkdown = markdownLinks.some((link) => start >= link.start && end <= link.end);
    if (!insideMarkdown) {
      plainUrls.push({ start, end, url: urlMatch[0] });
    }
  }

  const memoRefs: Array<{ start: number; end: number; uid: string }> = [];
  const memoRegex = new RegExp(MEMO_REF_REGEX.source, "g");
  let memoMatch;
  while ((memoMatch = memoRegex.exec(text)) !== null) {
    const start = memoMatch.index;
    const end = start + memoMatch[0].length;
    const insideMarkdown = markdownLinks.some((link) => start >= link.start && end <= link.end);
    if (!insideMarkdown) {
      memoRefs.push({ start, end, uid: memoMatch[1] });
    }
  }

  const allLinks: LinkInfo[] = [
    ...markdownLinks,
    ...plainUrls.map((link) => ({ ...link, text: link.url })),
    ...memoRefs
      .filter((ref) => validMemoUids.has(ref.uid))
      .map((ref) => ({
        start: ref.start,
        end: ref.end,
        text: getMemoDisplayText(ref.uid),
        url: `/memos/${ref.uid}`,
        isMemo: true,
        uid: ref.uid,
      })),
  ].sort((a, b) => a.start - b.start);

  for (const link of allLinks) {
    if (link.start > lastIndex) {
      result.push(text.slice(lastIndex, link.start));
    }
    if (link.isMemo) {
      result.push(
        <Link
          key={`memo-${keyIndex++}`}
          to={link.url}
          className="text-primary hover:underline underline-offset-2 transition-colors"
          onClick={(e) => e.stopPropagation()}
          title={`@${link.uid}`}
        >
          {link.text}
        </Link>,
      );
    } else {
      result.push(
        <a
          key={`link-${keyIndex++}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2 hover:text-primary/80 transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {link.text}
        </a>,
      );
    }
    lastIndex = link.end;
  }

  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex));
  }

  return result.length > 0 ? result : [text];
}

const lineStyles: Record<ParsedLine["type"], string> = {
  done: "text-foreground",
  "later-done": "text-muted-foreground line-through",
  dropped: "text-muted-foreground/60 line-through",
  learned: "text-muted-foreground italic",
  plain: "text-foreground",
};

const DailyLogContent = ({ content, className }: DailyLogContentProps) => {
  const memoUids = useMemo(() => extractMemoUids(content), [content]);
  const { data: memosByUid } = useMemosByUids(memoUids);

  const validMemoUids = useMemo(() => {
    return new Set(memosByUid?.keys() ?? []);
  }, [memosByUid]);

  const getDisplayText = (uid: string): string => {
    const snippet = memosByUid?.get(uid)?.snippet;
    return formatMemoDisplayText(uid, snippet);
  };

  const lines = content.split("\n");

  return (
    <pre className={cn("whitespace-pre-wrap break-words text-sm leading-6 font-sans", className)}>
      {lines.map((raw, i) => {
        if (raw.trim() === "") {
          return <br key={i} />;
        }
        const { prefix, text, type } = parseLine(raw);
        return (
          <div key={i} className={lineStyles[type]}>
            {prefix && <span className="text-muted-foreground select-none">{prefix}</span>}
            {linkifyText(text, getDisplayText, validMemoUids)}
          </div>
        );
      })}
    </pre>
  );
};

export default DailyLogContent;
