import { createContext, type Dispatch, type FC, type PropsWithChildren, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import { editorActions } from "./actions";
import { editorReducer } from "./reducer";
import type { EditorAction, EditorState } from "./types";
import { initialState } from "./types";

interface EditorContextValue {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  actions: typeof editorActions;
}

const EditorContext = createContext<EditorContextValue | null>(null);

export const useEditorContext = () => {
  const context = useContext(EditorContext);
  if (!context) {
    throw new Error("useEditorContext must be used within EditorProvider");
  }
  return context;
};

interface EditorProviderProps extends PropsWithChildren {
  initialEditorState?: EditorState;
}

export const EditorProvider: FC<EditorProviderProps> = ({ children, initialEditorState }) => {
  const [state, dispatch] = useReducer(editorReducer, initialEditorState || initialState);
  const previousInitialTypeRef = useRef(initialEditorState?.metadata.type);

  useEffect(() => {
    const currentInitialType = initialEditorState?.metadata.type;
    if (currentInitialType && currentInitialType !== previousInitialTypeRef.current) {
      previousInitialTypeRef.current = currentInitialType;
      if (currentInitialType !== state.metadata.type) {
        dispatch({ type: "SET_METADATA", payload: { type: currentInitialType } });
      }
    }
  }, [initialEditorState?.metadata.type, state.metadata.type]);

  const value = useMemo<EditorContextValue>(
    () => ({
      state,
      dispatch,
      actions: editorActions,
    }),
    [state],
  );

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
};
