'use client';

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const isVisible = (el: HTMLElement) => el.getClientRects().length > 0;

interface UseDialogOptions {
  open: boolean;
  /** Contenedor del diálogo: el foco queda atrapado dentro mientras está abierto. */
  containerRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  /**
   * Elementos fuera del contenedor que también forman parte del ciclo de Tab
   * (ej. el botón hamburguesa que en el menú móvil hace de "cerrar").
   */
  includeRefs?: RefObject<HTMLElement | null>[];
}

/**
 * Comportamiento de diálogo modal accesible (spec 012, WCAG 2.1.2 / 2.4.3):
 * al abrir enfoca el primer elemento, Tab/Shift+Tab no salen del diálogo,
 * Escape lo cierra, bloquea el scroll del body y al cerrar devuelve el foco al
 * elemento que lo abrió. La semántica (role="dialog", aria-modal,
 * aria-labelledby) la pone cada componente en su contenedor.
 */
export function useDialog({ open, containerRef, onClose, includeRefs = [] }: UseDialogOptions) {
  // Refs para no re-ejecutar el efecto (y perder el foco) en cada render.
  const onCloseRef = useRef(onClose);
  const includeRefsRef = useRef(includeRefs);
  useEffect(() => {
    onCloseRef.current = onClose;
    includeRefsRef.current = includeRefs;
  });

  useEffect(() => {
    if (!open) return;
    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = () => {
      const extra = includeRefsRef.current
        .map((ref) => ref.current)
        .filter((el): el is HTMLElement => !!el && isVisible(el));
      const inside = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isVisible);
      return [...extra, ...inside];
    };

    const initial = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).find(isVisible);
    (initial ?? container).focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const outside = !active || !items.includes(active);

      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      // Devuelve el foco al disparador si sigue en la página.
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
  }, [open, containerRef]);
}
