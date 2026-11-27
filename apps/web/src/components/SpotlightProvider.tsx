"use client";

import { useEffect } from "react";

/**
 * Drives the hover "spotlight" glow on `.spotlight-card` elements.
 *
 * Only the card under the pointer is updated, at most once per animation frame.
 * (Measuring every card on every mousemove forced a layout per card per event
 * and made card-heavy pages stutter.)
 */
export function SpotlightProvider() {
  useEffect(() => {
    // Touch devices have no hover glow; skip the listener entirely.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let frame = 0;
    let lastEvent: MouseEvent | null = null;

    const update = () => {
      frame = 0;
      const e = lastEvent;
      if (!e) return;
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".spotlight-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
      card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
    };

    const onMove = (e: MouseEvent) => {
      lastEvent = e;
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
