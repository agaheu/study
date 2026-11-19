import type { Page } from './content';
import { escapeHtml, renderInline, renderPage } from './markdown';

/** Renders a content/pages/*.md page; [[kpis]] and [[skill-matrix]] are filled from frontmatter values. */
export function renderMarkdownPage({ meta, body }: Page): string {
  const kpis = (meta.kpis ?? [])
    .map((k) => `<div class="card kpi"><b>${escapeHtml(k.value)}</b><span>${escapeHtml(k.label)}</span></div>`)
    .join('');
  const matrix = (meta.skillMatrix ?? [])
    .map(
      (g) =>
        `<div><h4>${escapeHtml(g.title)}</h4>` +
        g.items
          .map((it) => {
            const v = Number(it.value);
            const label = escapeHtml(it.label);
            return `<div class="bar"><label>${label}</label><div class="t" role="img" aria-label="${label} %${v}"><i class="${g.variant === 'de' ? 'de' : ''}" style="width:${v}%"></i></div><b>${v}%</b></div>`;
          })
          .join('') +
        (g.note ? `<p class="small">${renderInline(g.note)}</p>` : '') +
        '</div>',
    )
    .join('');
  return renderPage(
    body
      .replace(/^\[\[kpis\]\]$/m, `<div class="grid g3">${kpis}</div>`)
      .replace(/^\[\[skill-matrix\]\]$/m, `<div class="two">${matrix}</div>`),
  );
}
