const p2 = (n: number) => String(n).padStart(2, '0');

/** ISO 8601 with the local UTC offset, e.g. 2026-11-19T11:00:00+03:00 */
export function isoLocal(d: Date = new Date()): string {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return (
    `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}` +
    `${sign}${p2(Math.floor(a / 60))}:${p2(a % 60)}`
  );
}

/** YYYY-MM-DD in local time */
export function dayLocal(d: Date = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

export function shortDate(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '—';
}

/** ISO 8601 week key in local time, e.g. 2026-W47 (weeks start on Monday). */
export function isoWeekKey(d: Date = new Date()): string {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (t.getDay() + 6) % 7; // Monday = 0
  t.setDate(t.getDate() - day + 3); // Thursday of this week decides the year
  const firstThu = new Date(t.getFullYear(), 0, 4);
  const week = 1 + Math.round(((t.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getDay() + 6) % 7)) / 7);
  return `${t.getFullYear()}-W${p2(week)}`;
}

/** Turkish ablative suffix for a number as read aloud: 0'dan, 1'den, 3'ten, 6'dan, 10'dan, 12'den. */
export function ablative(n: number): string {
  const last = (
    n % 10 === 0 && n !== 0
      ? n % 100 === 0
        ? 'yüz'
        : ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'][(n % 100) / 10]
      : ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'][n % 10]
  ) as string;
  const vowels = last.match(/[aeıioöuü]/g) ?? ['e'];
  const back = 'aıou'.includes(vowels[vowels.length - 1]);
  const hard = /[çfhkpsşt]$/.test(last);
  return `'${hard ? 't' : 'd'}${back ? 'a' : 'e'}n`;
}
