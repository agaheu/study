import MarkdownIt from 'markdown-it';

// Pages (content/pages/*.md) are trusted repo content and may contain layout HTML.
const page = new MarkdownIt({ html: true, linkify: false, typographer: false });
// Inline fields (notes, intros, prompts) never contain HTML.
const safe = new MarkdownIt({ html: false, linkify: false, typographer: false });

for (const md of [page, safe]) {
  const defaultLink = md.renderer.rules.link_open ?? ((t, i, o, _e, s) => s.renderToken(t, i, o));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = String(tokens[idx].attrGet('href') ?? '');
    if (/^https?:/.test(href)) {
      tokens[idx].attrSet('target', '_blank');
      tokens[idx].attrSet('rel', 'noopener');
    }
    return defaultLink(tokens, idx, options, env, self);
  };
  md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';
}

export const renderPage = (src: string) => page.render(src);
export const renderBlock = (src: string) => safe.render(src);
export const renderInline = (src: string) => safe.renderInline(src);

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
