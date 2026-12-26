import { useLayoutEffect, useRef } from "react";
import type { ComponentProps, ReactNode } from "react";

/**
 * A text field that is as tall as its text, so that it never scrolls by itself.
 * The browsers without `field-sizing` get the height from here.
 */
export function Grow(props: ComponentProps<"textarea">): ReactNode {
  const field = useRef<HTMLTextAreaElement>(null);
  const { value } = props;
  useLayoutEffect(() => {
    const el = field.current;
    if (el === null || CSS.supports("field-sizing", "content")) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [value]);
  return <textarea ref={field} {...props} />;
}
