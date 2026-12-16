// AI-drawn art (ornaments, borders, motifs) as a JSON tree of SVG shapes.
//
// The AI never sends SVG markup. It sends nodes such as
//   {"tag": "path", "attrs": {"d": "M0 0 C…", "stroke": "accent"}}
// and only allow-listed tags and attributes survive. Every value is checked:
// numbers must be finite, path data and transforms may only contain their own
// grammar, and colours must be a palette key, a hex colour or "none". There is
// no way to express a script, a link, an external image, text or a filter.

export const ART_TAGS = ['g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'] as const;
export type ArtTag = typeof ART_TAGS[number];

export type ArtNode = {tag: ArtTag; attrs: Record<string, string | number>; children?: ArtNode[]};
export type ArtDef = {viewBox: [number, number, number, number]; nodes: ArtNode[]};

const NUMERIC = new Set(['cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'strokeWidth']);
const UNIT = new Set(['opacity', 'fillOpacity', 'strokeOpacity']);
const COLOR = new Set(['fill', 'stroke']);
const KEYWORD: Record<string, readonly string[]> = {
  strokeLinecap: ['butt', 'round', 'square'],
  strokeLinejoin: ['miter', 'round', 'bevel'],
  fillRule: ['nonzero', 'evenodd'],
};
const ALLOWED_ATTRS = new Set([...NUMERIC, ...UNIT, ...COLOR, ...Object.keys(KEYWORD), 'd', 'points', 'transform', 'strokeDasharray']);

const PALETTE_KEYS = ['background', 'surface', 'ink', 'accent', 'highlight', 'muted'];
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;
const NUMBER_LIST = /^[0-9eE.,\s+-]+$/;
const TRANSFORM = /^(\s*(translate|rotate|scale|skewX|skewY)\(\s*-?[0-9.]+(e-?\d+)?(\s*[,\s]\s*-?[0-9.]+(e-?\d+)?){0,2}\s*\)\s*)+$/;

const MAX_NODES = 400;
const MAX_DEPTH = 4;
const MAX_PATH_CHARS = 6000;
const MAX_TOTAL_CHARS = 40000;

const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const readViewBox = (raw: unknown): ArtDef['viewBox'] | null => {
  const parts = typeof raw === 'string' ? raw.trim().split(/[\s,]+/).map(Number) : Array.isArray(raw) ? raw.map(Number) : [];
  if (parts.length !== 4 || parts.some(n => !Number.isFinite(n))) return null;
  const [x, y, w, h] = parts;
  if (w <= 0 || h <= 0 || w > 4000 || h > 4000 || Math.abs(x) > 4000 || Math.abs(y) > 4000) return null;
  return [x, y, w, h];
};

const readValue = (name: string, value: unknown): string | number | null => {
  if (NUMERIC.has(name)) {
    const n = typeof value === 'number' ? value : typeof value === 'string' && /^-?[0-9.]+$/.test(value.trim()) ? Number(value) : NaN;
    return Number.isFinite(n) && Math.abs(n) <= 10000 ? n : null;
  }
  if (UNIT.has(name)) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
  }
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (COLOR.has(name)) return v === 'none' || PALETTE_KEYS.includes(v) || HEX.test(v) ? v : null;
  if (name in KEYWORD) return KEYWORD[name].includes(v) ? v : null;
  if (name === 'd') return v.length <= MAX_PATH_CHARS && PATH_DATA.test(v) ? v : null;
  if (name === 'points' || name === 'strokeDasharray') return v.length <= MAX_PATH_CHARS && NUMBER_LIST.test(v) ? v : null;
  if (name === 'transform') return v.length <= 200 && TRANSFORM.test(v) ? v : null;
  return null;
};

/** Validates one art definition from the AI. Returns null art if nothing usable remains. */
export const sanitizeArt = (raw: unknown): {art: ArtDef | null; issues: string[]} => {
  const issues: string[] = [];
  if (!isObject(raw)) return {art: null, issues: ['not an object; skipped']};
  const viewBox = readViewBox(raw.viewBox);
  if (!viewBox) return {art: null, issues: ['viewBox missing or invalid; skipped']};

  let count = 0;
  let chars = 0;
  const dropped = new Set<string>();
  const walk = (list: unknown, depth: number): ArtNode[] => {
    if (!Array.isArray(list) || depth > MAX_DEPTH) return [];
    const out: ArtNode[] = [];
    for (const item of list) {
      if (count >= MAX_NODES || chars >= MAX_TOTAL_CHARS) break;
      if (!isObject(item) || !(ART_TAGS as readonly string[]).includes(item.tag as string)) {
        dropped.add(`tag ${isObject(item) ? String(item.tag).slice(0, 20) : typeof item}`);
        continue;
      }
      count++;
      const attrs: Record<string, string | number> = {};
      for (const [rawName, value] of Object.entries(isObject(item.attrs) ? item.attrs : {})) {
        const name = camel(rawName);
        if (!ALLOWED_ATTRS.has(name)) {
          dropped.add(`attribute ${rawName.slice(0, 20)}`);
          continue;
        }
        const clean = readValue(name, value);
        if (clean === null) {
          dropped.add(`value of ${name}`);
          continue;
        }
        if (typeof clean === 'string') chars += clean.length;
        attrs[name] = clean;
      }
      const node: ArtNode = {tag: item.tag as ArtTag, attrs};
      if (item.tag === 'g') node.children = walk(item.children, depth + 1);
      out.push(node);
    }
    return out;
  };
  const nodes = walk(raw.nodes ?? raw.elements, 1);
  if (dropped.size) issues.push(`removed ${[...dropped].slice(0, 6).join(', ')}`);
  if (count >= MAX_NODES || chars >= MAX_TOTAL_CHARS) issues.push('too large; truncated');
  if (!nodes.length) return {art: null, issues: [...issues, 'no drawable shapes; skipped']};
  return {art: {viewBox, nodes}, issues};
};
