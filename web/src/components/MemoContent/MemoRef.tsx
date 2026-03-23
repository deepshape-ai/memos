import type { Element } from "hast";
import { Link } from "react-router-dom";
import { useMemo } from "@/hooks/useMemoQueries";
import { cn } from "@/lib/utils";
import { formatMemoDisplayText } from "@/utils/memo-ref";

interface MemoRefProps extends React.HTMLAttributes<HTMLSpanElement> {
  node?: Element;
  "data-memo-uid"?: string;
  children?: React.ReactNode;
}

export const MemoRef: React.FC<MemoRefProps> = ({ "data-memo-uid": dataMemoUid, className, ...props }) => {
  const uid = dataMemoUid || "";
  const { data: memo } = useMemo(`memos/${uid}`, { enabled: Boolean(uid) });

  return (
    <Link
      to={`/memos/${uid}`}
      className={cn("text-primary hover:underline underline-offset-2 transition-colors", className)}
      onClick={(e) => e.stopPropagation()}
      title={`@${uid}`}
      {...props}
    >
      {formatMemoDisplayText(uid, memo?.snippet)}
    </Link>
  );
};
