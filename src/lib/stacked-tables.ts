"use client";

import { useEffect } from "react";

/**
 * Give every cell of a `.table-stack` table a `data-label` from its column header, so the
 * phone layout in globals.css can show "LABEL value" rows. Cells that set their own
 * data-label keep it; cells spanning several columns get no label.
 *
 * Watches the whole body, so tables in portalled modals and drawers are covered too,
 * and relabels at most once per animation frame after React commits.
 */
export function useStackedTableLabels() {
  useEffect(() => {
    const element = document.body;

    let frame = 0;
    const label = () => {
      frame = 0;
      element.querySelectorAll<HTMLTableElement>("table.table-stack").forEach(labelTable);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(label);
    };

    label();
    // Only structure is observed, so setting attributes here cannot re-trigger the observer.
    const observer = new MutationObserver(schedule);
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}

function labelTable(table: HTMLTableElement) {
  const headerRow = table.tHead?.rows[0];
  if (!headerRow) return;

  const headers: string[] = [];
  for (const cell of Array.from(headerRow.cells)) {
    const text = cell.textContent?.trim() ?? "";
    for (let i = 0; i < cell.colSpan; i++) headers.push(i === 0 ? text : "");
  }

  const rows = [...Array.from(table.tBodies).flatMap((body) => Array.from(body.rows)), ...Array.from(table.tFoot?.rows ?? [])];
  for (const row of rows) {
    let column = 0;
    for (const cell of Array.from(row.cells)) {
      if (!cell.hasAttribute("data-label") || cell.hasAttribute("data-label-auto")) {
        const text = cell.colSpan > 1 ? "" : (headers[column] ?? "");
        if (cell.getAttribute("data-label") !== text) cell.setAttribute("data-label", text);
        cell.setAttribute("data-label-auto", "");
      }
      column += cell.colSpan;
    }
  }
}
