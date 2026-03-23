import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useMemo } from "react";
import { useMemos } from "@/hooks/useMemoQueries";
import i18n from "@/i18n";
import type { Memo } from "@/types/proto/api/v1/memo_service_pb";
import { MemoType } from "@/types/proto/api/v1/memo_service_pb";
import { getMemoUidFromName } from "@/utils/memo-ref";
import type { MemoSuggestionsProps } from "../types";
import { SuggestionsPopup } from "./SuggestionsPopup";
import { useSuggestions } from "./useSuggestions";

function getMemoSnippet(memo: Memo): string {
  const content = memo.content ?? "";
  return content.slice(0, 50).replace(/\n/g, " ");
}

function getMemoTime(memo: Memo): string {
  const date = memo.createTime ? timestampDate(memo.createTime) : null;
  if (!date) return "";
  return date.toLocaleDateString(i18n.language, { month: "short", day: "numeric" });
}

export default function MemoSuggestions({ editorRef, editorActions, enabled }: MemoSuggestionsProps) {
  const { data: memosResponse } = useMemos({
    pageSize: 100,
    orderBy: "create_time desc",
    filter: 'memo_type != "DAILY_LOG"',
  });

  const allMemos = useMemo(() => {
    const memos = memosResponse?.memos ?? [];
    return memos.filter((memo) => memo.type !== MemoType.DAILY_LOG);
  }, [memosResponse]);

  const { position, suggestions, selectedIndex, isVisible, handleItemSelect } = useSuggestions({
    editorRef,
    editorActions,
    triggerChar: "@",
    items: allMemos,
    filterItems: (memos, query) => {
      if (!query) return memos.slice(0, 10);
      const lowerQuery = query.toLowerCase();
      return memos
        .filter((memo) => {
          const uid = getMemoUidFromName(memo.name).toLowerCase();
          const content = (memo.content ?? "").toLowerCase();
          return uid.includes(lowerQuery) || content.includes(lowerQuery);
        })
        .slice(0, 10);
    },
    onAutocomplete: (memo, word, index, actions) => {
      const uid = getMemoUidFromName(memo.name);
      actions.removeText(index, word.length);
      actions.insertText(`@${uid} `);
    },
    enabled: enabled,
  });

  if (!isVisible || !position) {
    if (enabled && position && allMemos.length === 0) {
      return (
        <div
          className="z-20 absolute p-2 mt-1 -ml-2 max-w-48 rounded border bg-popover text-popover-foreground shadow-lg text-xs text-muted-foreground"
          style={{ left: position.left, top: position.top + position.height }}
        >
          No memos to reference
        </div>
      );
    }
    return null;
  }

  return (
    <SuggestionsPopup
      position={position}
      suggestions={suggestions}
      selectedIndex={selectedIndex}
      onItemSelect={handleItemSelect}
      getItemKey={(memo) => memo.name}
      renderItem={(memo) => {
        const uid = getMemoUidFromName(memo.name);
        const snippet = getMemoSnippet(memo);
        const time = getMemoTime(memo);
        return (
          <div className="flex flex-col gap-0.5 max-w-xs">
            <span className="font-medium text-sm truncate">{snippet || `@${uid}`}</span>
            <span className="text-xs text-muted-foreground truncate">
              @{uid}
              {time && <span className="ml-1 opacity-60">· {time}</span>}
            </span>
          </div>
        );
      }}
    />
  );
}
