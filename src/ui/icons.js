// @ts-check

/**
 * Inline SVG icon set (Lucide-style: 24x24 viewBox, 1.75 stroke width, currentColor).
 *
 * Returns a string with the full <svg> markup so it can be used in
 * `element.innerHTML = `${icon('save')} Salvar`` patterns or in template literals.
 */

const ICONS = {
  // Header / toolbar actions
  undo:
    '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 5 5v0a5 5 0 0 1-5 5H10"/>',
  save:
    '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  trash:
    '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  sun:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.93 4.93l1.41 1.41"/><path d="M17.66 17.66l1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M4.93 19.07l1.41-1.41"/><path d="M17.66 6.34l1.41-1.41"/>',
  moon:
    '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  search:
    '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  star:
    '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  starFilled:
    '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
  // Misc UI
  chevronDown:
    '<polyline points="6 9 12 15 18 9"/>',
  chevronRight:
    '<polyline points="9 6 15 12 9 18"/>',
  plus:
    '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  minus:
    '<line x1="5" y1="12" x2="19" y2="12"/>'
};

/**
 * Render an icon as an SVG string.
 * @param {string} name — key in ICONS
 * @param {{ size?: number, stroke?: number, className?: string, title?: string }} [opts]
 * @returns {string}
 */
export function icon(name, opts = {}) {
  const path = ICONS[name];
  if (!path) return '';
  const size = opts.size || 18;
  const stroke = opts.stroke || 1.75;
  const cls = opts.className ? ` class="${opts.className}"` : ' class="ic"';
  const title = opts.title ? `<title>${opts.title}</title>` : '';
  return (
    `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" ` +
    `fill="none" stroke="currentColor" stroke-width="${stroke}" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `${title}${path}</svg>`
  );
}

/**
 * Inject an SVG icon as the first child of a target element, replacing any
 * existing icon (an element with the `.ic` class).
 * @param {HTMLElement | null} el
 * @param {string} name
 * @param {Parameters<typeof icon>[1]} [opts]
 */
export function setIcon(el, name, opts) {
  if (!el) return;
  const existing = el.querySelector(':scope > .ic');
  if (existing) existing.remove();
  el.insertAdjacentHTML('afterbegin', icon(name, opts));
}

export default { icon, setIcon };
