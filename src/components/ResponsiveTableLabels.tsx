"use client";

import { useEffect } from "react";

/**
 * Hace responsivas TODAS las tablas dentro de una `.card` sin tocar cada celda:
 * copia el texto de cada encabezado (thead th) al atributo `data-label` de la
 * celda correspondiente (mismo índice de columna) en cada fila del tbody.
 *
 * El CSS de globals.css usa ese `data-label` para mostrar "Campo: valor" cuando
 * la tabla se apila en móvil (< 768px). En escritorio no tiene ningún efecto.
 *
 * Se re-ejecuta ante cualquier cambio del DOM (datos cargados por fetch, cambio
 * de pestaña, filtros...) mediante un MutationObserver con debounce por frame.
 */
export default function ResponsiveTableLabels() {
  useEffect(() => {
    let scheduled = false;

    const apply = () => {
      scheduled = false;
      document.querySelectorAll<HTMLTableElement>(".card table").forEach((table) => {
        const heads = Array.from(table.querySelectorAll("thead th")).map((th) =>
          (th.textContent || "").trim()
        );
        if (heads.length === 0) return;
        table.querySelectorAll("tbody tr").forEach((tr) => {
          Array.from(tr.children).forEach((cell, i) => {
            const el = cell as HTMLElement;
            if (el.hasAttribute("colspan") || el.getAttribute("colspan")) return;
            const label = heads[i];
            if (label && el.getAttribute("data-label") !== label) {
              el.setAttribute("data-label", label);
            }
          });
        });
      });
    };

    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(apply);
    };

    schedule();
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  return null;
}
