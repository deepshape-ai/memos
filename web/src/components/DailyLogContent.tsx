import { cn } from "@/lib/utils";

interface DailyLogContentProps {
  content: string;
  className?: string;
}

interface ParsedLine {
  prefix: string;
  text: string;
  type: "done" | "later-done" | "dropped" | "learned" | "plain";
}

// Matches markdown links [text](url) and plain URLs (http:// or https://)
const MARKDOWN_LINK_REGEX = /\[([^\]]+)\]\(([^)]+)\)/g;
const URL_REGEX = /https?:\/\/[^\s<>(){}[\]"']+/g;

function parseLine(raw: string): ParsedLine {
  if (raw.startsWith("* ")) return { prefix: "* ", text: raw.slice(2), type: "done" };
  if (raw.startsWith("+ ")) return { prefix: "+ ", text: raw.slice(2), type: "later-done" };
  if (raw.startsWith("- ")) return { prefix: "- ", text: raw.slice(2), type: "dropped" };
  if (raw.startsWith("? ")) return { prefix: "? ", text: raw.slice(2), type: "learned" };
  return { prefix: "", text: raw, type: "plain" };
}

function linkifyText(text: string): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  let lastIndex = 0;
  let keyIndex = 0;

  // First pass: find all markdown links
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

  // Second pass: find all plain URLs (excluding those inside markdown links)
  const plainUrls: Array<{ start: number; end: number; url: string }> = [];
  const urlRegex = new RegExp(URL_REGEX.source, "g");
  let urlMatch;
  while ((urlMatch = urlRegex.exec(text)) !== null) {
    const start = urlMatch.index;
    const end = start + urlMatch[0].length;
    // Check if this URL is inside a markdown link
    const insideMarkdown = markdownLinks.some((link) => start >= link.start && end <= link.end);
    if (!insideMarkdown) {
      plainUrls.push({ start, end, url: urlMatch[0] });
    }
  }

  // Merge and sort all links by position
  type LinkInfo = { start: number; end: number; text: string; url: string };
  const allLinks: LinkInfo[] = [...markdownLinks, ...plainUrls.map((link) => ({ ...link, text: link.url }))].sort(
    (a, b) => a.start - b.start,
  );

  // Build result
  for (const link of allLinks) {
    // Add text before this link
    if (link.start > lastIndex) {
      result.push(text.slice(lastIndex, link.start));
    }
    // Add the link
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
    lastIndex = link.end;
  }

  // Add remaining text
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
            {linkifyText(text)}
          </div>
        );
      })}
    </pre>
  );
};

export default DailyLogContent;
