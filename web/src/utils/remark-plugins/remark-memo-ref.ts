import type { Root, Text } from "mdast";
import type { Node as UnistNode } from "unist";
import { visit } from "unist-util-visit";
import { parseMemoRefsFromText } from "@/utils/memo-ref";

interface MemoRefNode {
  type: "memoRefNode";
  value: string;
  data?: {
    hName: string;
    hProperties: {
      className: string;
      "data-memo-uid": string;
    };
    hChildren: Array<{ type: "text"; value: string }>;
  };
}

function createMemoRefNode(uid: string): MemoRefNode {
  return {
    type: "memoRefNode",
    value: uid,
    data: {
      hName: "span",
      hProperties: {
        className: "memo-ref",
        "data-memo-uid": uid,
      },
      hChildren: [{ type: "text", value: `@${uid}` }],
    },
  };
}

export const remarkMemoRef = () => {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (node.type !== "text" || !parent || index === null) return;

      const textNode = node as Text;
      const text = textNode.value;
      const segments = parseMemoRefsFromText(text);

      if (segments.every((seg) => seg.type === "text")) {
        return;
      }

      const newNodes = segments.map((segment) => {
        if (segment.type === "memo-ref") {
          return createMemoRefNode(segment.value);
        }
        return {
          type: "text",
          value: segment.value,
        } as Text;
      });

      if (typeof index === "number" && parent) {
        (parent.children as UnistNode[]).splice(index, 1, ...(newNodes as UnistNode[]));
      }
    });
  };
};
