import { useEffect, useRef } from "react";
import type { Memo } from "@/types/proto/api/v1/memo_service_pb";
import type { EditorRefActions } from "../Editor";
import { cacheService } from "../services";
import { useEditorContext } from "../state";

interface UseMemoInitOptions {
  editorRef: React.RefObject<EditorRefActions | null>;
  memo?: Memo;
  cacheKey?: string;
  username: string;
  autoFocus?: boolean;
  defaultContent?: string;
  defaultCreateTime?: Date;
  defaultUpdateTime?: Date;
}

export const useMemoInit = ({
  editorRef,
  memo,
  cacheKey,
  username,
  autoFocus,
  defaultContent,
  defaultCreateTime,
  defaultUpdateTime,
}: UseMemoInitOptions) => {
  const { state, actions, dispatch } = useEditorContext();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    // If memo was already loaded via initialEditorState, only load cache
    if (memo) {
      // Memo state was set synchronously via initialEditorState
      // Only need to focus if autoFocus
    } else {
      // Load cached content for new memos
      const cachedContent = cacheService.load(cacheService.key(username, cacheKey));
      if (cachedContent) {
        dispatch(actions.updateContent(cachedContent));
      } else if (defaultContent) {
        dispatch(actions.updateContent(defaultContent));
      }
      if (defaultCreateTime || defaultUpdateTime) {
        dispatch(
          actions.setTimestamps({
            createTime: defaultCreateTime,
            updateTime: defaultUpdateTime,
          }),
        );
      }
    }

    if (autoFocus) {
      setTimeout(() => editorRef.current?.focus(), 100);
    }
  }, [
    memo,
    cacheKey,
    username,
    autoFocus,
    defaultContent,
    defaultCreateTime,
    defaultUpdateTime,
    actions,
    dispatch,
    editorRef,
    state.content,
  ]);
};
