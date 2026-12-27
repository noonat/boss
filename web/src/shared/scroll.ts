import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const wide = "(min-width: 64rem)";

/** Whether the columns are beside each other. Without that, the page itself scrolls. */
export function useWide(): boolean {
  const [is, setIs] = useState(() => typeof window !== "undefined" && window.matchMedia(wide).matches);
  useEffect(() => {
    const query = window.matchMedia(wide);
    const read = () => {
      setIs(query.matches);
    };
    read();
    query.addEventListener("change", read);
    return () => {
      query.removeEventListener("change", read);
    };
  }, []);
  return is;
}

/** What scrolls `el`: its column, or the page. */
export function scrollerOf(el: HTMLElement): HTMLElement {
  const column = el.closest<HTMLElement>("[data-column]");
  return column !== null && getComputedStyle(column).overflowY !== "visible" ? column : (document.scrollingElement as HTMLElement);
}

const bottomOf = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight;

/** What covers the top of the scrolling area on a phone, and what covers its bottom. */
export function covered(root: HTMLElement): { readonly top: number; readonly bottom: number } {
  const height = (name: string) => root.querySelector<HTMLElement>(`[data-stays="${name}"]`)?.offsetHeight ?? 0;
  const note = Number.parseFloat(getComputedStyle(root).getPropertyValue("--note")) || 0;
  return { top: height("notice") + height("top") + note, bottom: height("bottom") };
}

/** Scrolls so that the top of `el` is just under what covers the page. */
export function toTop(root: HTMLElement, el: HTMLElement): void {
  const box = scrollerOf(el);
  const edge = box === document.scrollingElement ? 0 : box.getBoundingClientRect().top;
  const cover = box === document.scrollingElement ? covered(root).top : 0;
  box.scrollTop += el.getBoundingClientRect().top - edge - cover - 8;
}

/** The note above a mockup is open. On a phone, scrolling to the end would then hide it. */
const reading = () => document.querySelector('[data-note="open"]') !== null;

interface Follow {
  readonly root: RefObject<HTMLElement | null>;
  readonly thread: RefObject<HTMLElement | null>;
  /** The conversation is on the screen. */
  readonly shown: boolean;
  /** The request that is open, which is shown from its top. */
  readonly asked: string | undefined;
  /** Changes when another conversation is shown. */
  readonly id: string;
  /** Opens at the message with this time instead of at the end. */
  readonly from?: number | undefined;
}

/**
 * Keeps the end of a conversation in view while it grows, unless the user has
 * scrolled away from it. A request that is taller than the screen is shown from
 * its top, because its question has to be in view and not its button. When the
 * column gets another width, all text wraps differently, and the entry at the
 * top of the screen stays where it was.
 */
export function useFollow({ root, thread, shown, asked, id, from }: Follow): void {
  const follows = useRef(true);
  useLayoutEffect(() => {
    const list = thread.current;
    const base = root.current;
    if (list === null || base === null || !shown) {
      return;
    }
    const start = () => {
      const box = scrollerOf(list);
      if (box === document.scrollingElement && reading()) {
        return;
      }
      const target = from === undefined ? undefined : [...list.querySelectorAll<HTMLElement>("[data-at]")].find((e) => Number(e.dataset["at"]) >= from);
      if (target !== undefined) {
        follows.current = false;
        toTop(base, target);
        return;
      }
      follows.current = true;
      box.scrollTop = box.scrollHeight;
      const card = list.querySelector<HTMLElement>("#request");
      const { top, bottom } = covered(base);
      if (card !== null && card.offsetHeight > box.clientHeight - top - bottom - 32) {
        follows.current = false;
        toTop(base, card);
      }
    };
    start();
    let live = true;
    let width = list.offsetWidth;
    let first: { readonly el: HTMLElement; readonly at: number } | undefined;
    const mark = () => {
      const box = scrollerOf(list);
      const edge = box === document.scrollingElement ? covered(base).top : box.getBoundingClientRect().top;
      const el = [...list.querySelectorAll<HTMLElement>("[data-at], #request")].find((e) => e.getBoundingClientRect().bottom > edge);
      first = el === undefined ? undefined : { el, at: el.getBoundingClientRect().top };
    };
    void document.fonts.ready.then(() => {
      if (live) {
        start();
      }
    });
    const grown = new ResizeObserver(() => {
      const box = scrollerOf(list);
      if (list.offsetWidth !== width) {
        width = list.offsetWidth;
        if (follows.current) {
          box.scrollTop = box.scrollHeight;
        } else if (first !== undefined) {
          box.scrollTop += first.el.getBoundingClientRect().top - first.at;
        }
      } else if (follows.current && !(box === document.scrollingElement && reading())) {
        box.scrollTop = box.scrollHeight;
      }
    });
    grown.observe(list);
    const moved = () => {
      follows.current = bottomOf(scrollerOf(list)) < 80;
      mark();
    };
    mark();
    window.addEventListener("scroll", moved, { capture: true, passive: true });
    window.addEventListener("boss-note", start);
    return () => {
      live = false;
      grown.disconnect();
      window.removeEventListener("scroll", moved, { capture: true });
      window.removeEventListener("boss-note", start);
    };
  }, [root, thread, shown, asked, id, from]);
}

/**
 * Sets `--keyboard` to the height that an on-screen keyboard covers. iOS lays
 * its keyboard over the page and changes only the visual viewport, so a message
 * box that sticks to the bottom of the page would be under it.
 */
export function useKeyboard(): void {
  useEffect(() => {
    const view = window.visualViewport;
    if (view === null) {
      return;
    }
    const page = document.documentElement;
    const set = () => {
      const hidden = Math.round(window.innerHeight - view.height - view.offsetTop);
      // The two heights also differ for a moment while a page loads, and as long
      // as the user has zoomed in. Neither is a keyboard.
      const typing = document.activeElement?.matches("input, textarea") === true;
      if (typing && hidden > 60 && view.scale < 1.05) {
        page.style.setProperty("--keyboard", `${hidden}px`);
      } else {
        page.style.removeProperty("--keyboard");
      }
    };
    set();
    view.addEventListener("resize", set);
    view.addEventListener("scroll", set);
    window.addEventListener("resize", set);
    document.addEventListener("focusin", set);
    document.addEventListener("focusout", set);
    return () => {
      view.removeEventListener("resize", set);
      view.removeEventListener("scroll", set);
      window.removeEventListener("resize", set);
      document.removeEventListener("focusin", set);
      document.removeEventListener("focusout", set);
      page.style.removeProperty("--keyboard");
    };
  }, []);
}
