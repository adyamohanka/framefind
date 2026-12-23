// A small reader for .xlsx sheets: text, numbers and booleans, one table per sheet.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const text = (xml) => { let s = ''; for (const m of xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) s += m[1]; return decode(s); };
const column = (ref) => { let n = 0; for (const c of ref) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; };
const attr = (tag, name) => tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];

// `entries` is a list of { name, read() } from the unzipped workbook.
export function readXlsx(entries) {
  const get = (name) => entries.find((e) => e.name === name)?.read().toString('utf8') ?? '';
  const shared = [...get('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => text(m[1] ?? ''));
  const targets = new Map([...get('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s([^>]*)>/g)].map((m) => [attr(m[1], 'Id'), attr(m[1], 'Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  return [...get('xl/workbook.xml').matchAll(/<sheet\s([^>]*)>/g)].map((m) => {
    const xml = get(targets.get(attr(m[1], 'r:id')) ?? ''), rows = [];
    for (const r of xml.matchAll(/<row[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const row = [];
      let next = 0;
      for (const c of (r[1] ?? '').matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], 'r'), i = ref ? column(ref) : next, type = attr(c[1], 't'), v = c[2]?.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1];
        row[i] = type === 's' ? shared[+v] ?? '' : type === 'inlineStr' ? text(c[2] ?? '') : type === 'b' ? (v === '1' ? 'true' : 'false') : decode(v ?? '');
        next = i + 1;
      }
      if (row.some((x) => x)) rows.push(Array.from(row, (x) => x ?? ''));
    }
    const columns = (rows.shift() ?? []).map((h) => h.trim());
    return { sheet: decode(attr(m[1], 'name') ?? ''), columns, rows: rows.map((x) => columns.map((_, i) => x[i] ?? '')) };
  });
}
