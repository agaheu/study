import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateContent } from '../scripts/validate-content.mjs';

// The example in CONTENT_AUTHORING.md must validate when dropped into content/quiz/.
const guide = readFileSync(new URL('../CONTENT_AUTHORING.md', import.meta.url), 'utf8');
const example = /`content\/tracks\/da-ae\/quiz\/modul-3-ek\.json`:\s*```json\n([\s\S]*?)```/.exec(guide)![1];

let dir = '';
function contentCopy() {
  dir = mkdtempSync(join(tmpdir(), 'vkm-content-'));
  cpSync(new URL('../content', import.meta.url), dir, { recursive: true });
  mkdirSync(join(dir, 'tracks/da-ae/quiz'), { recursive: true });
  return dir;
}
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

describe('CONTENT_AUTHORING örneği', () => {
  it('yeni quiz dosyası doğrulamadan geçer ve sayılır', () => {
    const root = contentCopy();
    writeFileSync(join(root, 'tracks/da-ae/quiz/modul-3-ek.json'), example);
    const r = validateContent(root);
    expect(r.errors).toEqual([]);
    expect(r.counts.tracks['da-ae'].quiz).toBe(22);
  });

  it('hatalı dosya anlaşılır hata verir', () => {
    const root = contentCopy();
    const bad = JSON.parse(example);
    bad[0].answerIndex = 9;
    bad[0].moduleId = 99;
    writeFileSync(join(root, 'tracks/da-ae/quiz/bozuk.json'), JSON.stringify([...bad, { ...bad[0] }]));
    const errors = validateContent(root).errors.join('\n');
    expect(errors).toContain('answerIndex seçenek sayısından büyük');
    expect(errors).toContain('moduleId 99 yok');
    expect(errors).toContain('tekrar eden id "q-m3-01"');
  });

  it('bilinmeyen dosya reddedilir', () => {
    const root = contentCopy();
    writeFileSync(join(root, 'rastgele.json'), '{}');
    expect(validateContent(root).errors.join('\n')).toContain('rastgele.json: hangi şemaya ait olduğu bilinmiyor');
  });
});
