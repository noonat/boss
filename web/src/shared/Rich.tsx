import { Fragment } from "react";
import type { ReactNode } from "react";

import type { Block } from "../story/index.js";

/** The class names that a direction gives to the parts of a message. */
export interface RichClasses {
  readonly p: string;
  readonly list: string;
  readonly code: string;
  readonly link: string;
  readonly pre: string;
  readonly file: string;
}

/** Text with `code` and [[file:line]] in it. */
export function Inline({ text, css }: { readonly text: string; readonly css: Pick<RichClasses, "code" | "link"> }): ReactNode {
  return text.split(/(`[^`]*`|\[\[[^\]]+\]\])/).map((part, i) => {
    if (part.startsWith("`")) {
      return (
        <code className={css.code} key={i}>
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("[[")) {
      return (
        <a
          className={css.link}
          key={i}
          href="#file"
          onClick={(e) => {
            e.preventDefault();
          }}
        >
          {part.slice(2, -2)}
        </a>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** What an agent wrote: paragraphs, lists and code. */
export function Rich({ blocks, css }: { readonly blocks: readonly Block[]; readonly css: RichClasses }): ReactNode {
  return blocks.map((block, i) => {
    if (typeof block === "string") {
      return (
        <p className={css.p} key={i}>
          <Inline text={block} css={css} />
        </p>
      );
    }
    if ("list" in block) {
      const List = block.ordered === true ? "ol" : "ul";
      return (
        <List className={css.list} key={i}>
          {block.list.map((entry) => (
            <li key={entry}>
              <Inline text={entry} css={css} />
            </li>
          ))}
        </List>
      );
    }
    return (
      <figure className={css.pre} key={i}>
        {block.file !== undefined && <figcaption className={css.file}>{block.file}</figcaption>}
        <pre tabIndex={0} {...(block.wraps === true ? { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } as const } : {})}>
          <code>{block.code}</code>
        </pre>
      </figure>
    );
  });
}
