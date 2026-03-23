import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { toast } from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import useCurrentUser from "@/hooks/useCurrentUser";
import { memoKeys } from "@/hooks/useMemoQueries";
import { userKeys } from "@/hooks/useUserQueries";
import { handleError } from "@/lib/error";
import { cn } from "@/lib/utils";
import { MemoType, Visibility } from "@/types/proto/api/v1/memo_service_pb";
import { useTranslate } from "@/utils/i18n";
import { convertVisibilityFromString } from "@/utils/memo";
import { EditorContent, EditorMetadata, EditorToolbar, FocusModeExitButton, FocusModeOverlay, TimestampPopover } from "./components";
import { FOCUS_MODE_STYLES } from "./constants";
import type { EditorRefActions } from "./Editor";
import { useAutoSave, useFocusMode, useKeyboard, useMemoInit } from "./hooks";
import { cacheService, errorService, memoService, validationService } from "./services";
import { EditorProvider, useEditorContext } from "./state";
import type { EditorState } from "./state/types";
import { initialState } from "./state/types";
import type { MemoEditorProps } from "./types";

function getInitialEditorState(
  memo: MemoEditorProps["memo"],
  defaultType: MemoEditorProps["defaultType"],
  defaultVisibility: MemoEditorProps["defaultVisibility"],
  userGeneralSetting: { memoVisibility?: string } | null | undefined,
): EditorState {
  if (memo) {
    return {
      ...initialState,
      content: memo.content ?? "",
      metadata: {
        ...initialState.metadata,
        visibility: memo.visibility,
        type: defaultType ?? memo.type,
        attachments: memo.attachments,
        relations: memo.relations,
        location: memo.location,
      },
      timestamps: {
        createTime: memo.createTime ? timestampDate(memo.createTime) : undefined,
        updateTime: memo.updateTime ? timestampDate(memo.updateTime) : undefined,
      },
    };
  }

  const visibility =
    defaultVisibility ??
    (userGeneralSetting?.memoVisibility ? convertVisibilityFromString(userGeneralSetting.memoVisibility) : Visibility.PRIVATE);
  const type = defaultType ?? MemoType.MEMO;

  return {
    ...initialState,
    metadata: {
      ...initialState.metadata,
      visibility,
      type,
    },
  };
}

const MemoEditor = (props: MemoEditorProps) => {
  const { userGeneralSetting } = useAuth();
  const initialEditorState = useMemo(
    () => getInitialEditorState(props.memo, props.defaultType, props.defaultVisibility, userGeneralSetting),
    [props.memo, props.defaultType, props.defaultVisibility, userGeneralSetting],
  );

  return (
    <EditorProvider initialEditorState={initialEditorState}>
      <MemoEditorImpl {...props} />
    </EditorProvider>
  );
};

const MemoEditorImpl: React.FC<MemoEditorProps> = ({
  className,
  cacheKey,
  memo,
  parentMemoName,
  autoFocus,
  placeholder,
  defaultContent,
  defaultVisibility: defaultVisibilityProp,
  defaultType,
  defaultCreateTime,
  defaultUpdateTime,
  hideVisibilitySelector = false,
  hideInsertMenu = false,
  hideMetadata = false,
  hideTimestamps = false,
  customValidator,
  onConfirm,
  onCancel,
}) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const currentUser = useCurrentUser();
  const editorRef = useRef<EditorRefActions>(null);
  const { state, actions, dispatch } = useEditorContext();

  const memoName = memo?.name;

  useMemoInit({
    editorRef,
    memo,
    cacheKey,
    username: currentUser?.name ?? "",
    autoFocus,
    defaultContent,
    defaultCreateTime,
    defaultUpdateTime,
  });

  // Auto-save content to localStorage
  useAutoSave(state.content, currentUser?.name ?? "", cacheKey);

  // Focus mode management with body scroll lock
  useFocusMode(state.ui.isFocusMode);

  const handleToggleFocusMode = () => {
    dispatch(actions.toggleFocusMode());
  };

  const validation = (() => {
    const result = validationService.canSave(state);
    if (!result.valid || !customValidator) {
      return result;
    }
    return customValidator(state);
  })();

  useKeyboard(editorRef, { onSave: handleSave });

  async function handleSave() {
    // Validate before saving
    const { valid, reason } = validation;
    if (!valid) {
      toast.error(reason || "Cannot save");
      return;
    }

    dispatch(actions.setLoading("saving", true));

    try {
      const result = await memoService.save(state, { memoName, parentMemoName });

      if (!result.hasChanges) {
        toast.error(t("editor.no-changes-detected"));
        onCancel?.();
        return;
      }

      // Clear localStorage cache on successful save
      cacheService.clear(cacheService.key(currentUser?.name ?? "", cacheKey));

      // Invalidate React Query cache to refresh memo lists across the app
      const invalidationPromises = [
        queryClient.invalidateQueries({ queryKey: memoKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: userKeys.stats() }),
      ];

      // If this was a comment, also invalidate the comments query for the parent memo
      if (parentMemoName) {
        invalidationPromises.push(queryClient.invalidateQueries({ queryKey: memoKeys.comments(parentMemoName) }));
      }

      await Promise.all(invalidationPromises);

      // Daily log uses upsert — keep editor content after save so the user
      // can continue editing. The query invalidation will update the memo prop
      // via the parent component's React key change.
      const isDailyLog = state.metadata.type === MemoType.DAILY_LOG;
      if (isDailyLog) {
        toast.success(t("daily-log.saved"));
      }
      if (!isDailyLog) {
        // Reset editor state to initial values for regular memos
        dispatch(actions.reset());
        if (!memoName && defaultVisibilityProp) {
          dispatch(actions.setMetadata({ visibility: defaultVisibilityProp }));
        }
        if (!memoName && defaultType !== undefined) {
          dispatch(actions.setMetadata({ type: defaultType }));
        }
        if (!memoName && (defaultCreateTime || defaultUpdateTime)) {
          dispatch(actions.setTimestamps({ createTime: defaultCreateTime, updateTime: defaultUpdateTime }));
        }
      }

      // Notify parent component of successful save
      onConfirm?.(result.memoName);
    } catch (error) {
      handleError(error, toast.error, {
        context: "Failed to save memo",
        fallbackMessage: errorService.getErrorMessage(error),
      });
    } finally {
      dispatch(actions.setLoading("saving", false));
    }
  }

  return (
    <>
      <FocusModeOverlay isActive={state.ui.isFocusMode} onToggle={handleToggleFocusMode} />

      {/*
        Layout structure:
        - Uses justify-between to push content to top and bottom
        - In focus mode: becomes fixed with specific spacing, editor grows to fill space
        - In normal mode: stays relative with max-height constraint
      */}
      <div
        className={cn(
          "group relative w-full flex flex-col justify-between items-start bg-card px-4 pt-3 pb-1 rounded-lg border border-border gap-2",
          FOCUS_MODE_STYLES.transition,
          state.ui.isFocusMode && cn(FOCUS_MODE_STYLES.container.base, FOCUS_MODE_STYLES.container.spacing),
          className,
        )}
      >
        {/* Exit button is absolutely positioned in top-right corner when active */}
        <FocusModeExitButton isActive={state.ui.isFocusMode} onToggle={handleToggleFocusMode} title={t("editor.exit-focus-mode")} />

        {memoName && !hideTimestamps && (
          <div className="w-full -mb-1">
            <TimestampPopover />
          </div>
        )}

        {/* Editor content grows to fill available space in focus mode */}
        <EditorContent ref={editorRef} placeholder={placeholder} autoFocus={autoFocus} />

        {/* Metadata and toolbar grouped together at bottom */}
        <div className="w-full flex flex-col gap-2">
          {!hideMetadata && <EditorMetadata memoName={memoName} />}
          <EditorToolbar
            onSave={handleSave}
            canSave={validation.valid}
            onCancel={onCancel}
            memoName={memoName}
            hideVisibilitySelector={hideVisibilitySelector}
            hideInsertMenu={hideInsertMenu}
          />
        </div>
      </div>
    </>
  );
};

export default MemoEditor;
