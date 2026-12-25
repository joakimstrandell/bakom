import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { clsx } from "clsx";
import styles from "./PeekSheet.module.css";

export type PeekSheetProps = {
  open: boolean;
  onClose: () => void;
  handleLabel: string;
  titleId: string;
  className?: string;
  children: ReactNode;
};

/**
 * A sheet that opens halfway, with the page behind still usable, and can be pulled up.
 *
 * The browser's own scrolling moves it. Half and full height are scroll snap points in the
 * same scroll area as the content, so pulling the sheet and scrolling the content are one
 * movement and stay smooth when JavaScript is busy. Nothing here may move it on touch events.
 */
export function PeekSheet({ open, ...props }: PeekSheetProps) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  if (!mounted) return null;
  return <Sheet open={open} onClosed={() => setMounted(false)} {...props} />;
}

const half = (scroller: HTMLElement) => scroller.clientHeight / 2;
const full = (scroller: HTMLElement) => scroller.clientHeight;

/** The page is dimmed only above half height, where the sheet starts to cover it */
const dimAt = (scroller: HTMLElement, top: number) =>
  Math.min(1, Math.max(0, (top - half(scroller)) / (full(scroller) - half(scroller))));

/** A critically damped spring, close to the one iOS uses for sheets */
const SPRING = { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)" };

function Sheet({
  open,
  onClose,
  onClosed,
  handleLabel,
  titleId,
  className,
  children,
}: PeekSheetProps & { onClosed: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);

  /**
   * Slides to a resting place, which needs no script per frame. It moves the whole scroll area
   * instead of the sheet in it, because Safari counts a moving sheet's snap points where the
   * sheet is at that moment, and would come to rest in the wrong place.
   */
  const moveTo = useCallback((top: number, onDone?: () => void) => {
    const area = scroller.current!;
    const from = Math.min(area.scrollTop, full(area));
    const up = top > from;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timing = {
      ...SPRING,
      duration: reduced ? 0 : SPRING.duration,
      fill: "forwards" as const,
    };

    // The scroll area ends at the bottom of the screen, so going down it scrolls only at the end
    area.scrollTop = up ? top : from;
    const slide = area.animate(
      { translate: up ? [`0 ${top - from}px`, "0 0"] : ["0 0", `0 ${from - top}px`] },
      timing
    );
    const dim = backdrop.current!.animate(
      { opacity: [dimAt(area, from), dimAt(area, top)] },
      timing
    );
    const cancel = () => {
      slide.cancel();
      dim.cancel();
    };
    slide.onfinish = () => {
      area.scrollTop = top;
      backdrop.current!.style.opacity = String(dimAt(area, top));
      if (onDone) onDone();
      else cancel();
    };
    return cancel;
  }, []);

  useSlide({ open, moveTo, scroller, sheet, onClosed });
  useRest({ open, scroller, backdrop, onClose, onExpandedChange: setExpanded });

  // Escape closes it, unless a dialog or menu is open on top and takes the key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector(":popover-open")) onClose();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [open, onClose]);

  // At full height it covers the page. Lower it when Tab moves on to something behind it.
  useEffect(() => {
    if (!open || !expanded) return;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Element;
      if (sheet.current?.contains(target) || target.closest("[popover]")) return;
      moveTo(half(scroller.current!));
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open, expanded, moveTo]);

  return (
    <>
      <div
        ref={backdrop}
        className={styles.backdrop}
        data-active={(open && expanded) || undefined}
        onClick={onClose}
      />
      <div ref={scroller} className={styles.scroller} inert={!open}>
        <div className={styles.closed} />
        <div className={styles.half} />
        <section
          ref={sheet}
          role="dialog"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={clsx(styles.sheet, className)}
        >
          <button
            type="button"
            className={styles.handle}
            aria-label={handleLabel}
            aria-expanded={expanded}
            onClick={() => moveTo(expanded ? half(scroller.current!) : full(scroller.current!))}
          >
            <span className={styles.grip} />
          </button>
          {children}
        </section>
      </div>
    </>
  );
}

/** Slides in when it opens and out when it closes, and looks after the focus. */
function useSlide({
  open,
  moveTo,
  scroller,
  sheet,
  onClosed,
}: {
  open: boolean;
  moveTo: (top: number, onDone?: () => void) => () => void;
  scroller: RefObject<HTMLDivElement | null>;
  sheet: RefObject<HTMLElement | null>;
  onClosed: () => void;
}) {
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });

  useLayoutEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    const element = sheet.current!;
    moveTo(half(scroller.current!));
    element.focus({ preventScroll: true });
    return () => {
      const inside = element.contains(document.activeElement);
      if (inside && before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, [open, moveTo, scroller, sheet]);

  useEffect(() => {
    if (open) return;
    return moveTo(0, () => closed.current());
  }, [open, moveTo]);
}

/** Dims the page as the sheet rises above half, and notices where it comes to rest. */
function useRest({
  open,
  scroller,
  backdrop,
  onClose,
  onExpandedChange,
}: {
  open: boolean;
  scroller: RefObject<HTMLDivElement | null>;
  backdrop: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onExpandedChange: (expanded: boolean) => void;
}) {
  useEffect(() => {
    const area = scroller.current!;
    let touching = false;
    let timer = 0;

    const rest = () => {
      if (touching || !open) return;
      if (area.scrollTop < 2) onClose();
      else onExpandedChange(area.scrollTop > full(area) - 2);
    };
    // Safari only recently got `scrollend`
    const restSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(rest, 100);
    };
    const onScroll = () => {
      backdrop.current!.style.opacity = String(dimAt(area, area.scrollTop));
      restSoon();
    };
    const onTouchStart = () => {
      touching = true;
    };
    const onTouchEnd = (event: TouchEvent) => {
      touching = event.touches.length > 0;
      restSoon();
    };

    const passive = { passive: true };
    area.addEventListener("scroll", onScroll, passive);
    area.addEventListener("touchstart", onTouchStart, passive);
    area.addEventListener("touchend", onTouchEnd, passive);
    area.addEventListener("touchcancel", onTouchEnd, passive);
    return () => {
      window.clearTimeout(timer);
      area.removeEventListener("scroll", onScroll);
      area.removeEventListener("touchstart", onTouchStart);
      area.removeEventListener("touchend", onTouchEnd);
      area.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [open, scroller, backdrop, onClose, onExpandedChange]);
}
