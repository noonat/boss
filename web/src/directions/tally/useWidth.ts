import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/** The width of an element, kept up to date. */
export function useWidth<E extends HTMLElement>(first: number): readonly [RefObject<E | null>, number] {
  const box = useRef<E>(null);
  const [width, setWidth] = useState(first);
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) {
      return;
    }
    const read = () => {
      setWidth(el.clientWidth);
    };
    read();
    const seen = new ResizeObserver(read);
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);
  return [box, width];
}
