// Dataset IDs and steps are part of saved bindings. The hashes cover the
// complete upstream files, including whitespace, not just the selected HEX.
export const paletteNames = {hkia: 'HKIA · 同材质三阶', trend: '潮流色 · 独立色卡'};
const cacheKey = source => 'env-art.palette.v1.' + source;
let pins;

async function sourcePin(source) {
  if (!Object.hasOwn(paletteNames, source)) throw Error('未知色板数据集');
  if (!pins) {
    const response = await fetch(new URL('./palette-sources.json', import.meta.url));
    if (!response.ok) throw Error('无法读取随工具提供的色板版本清单');
    pins = await response.json();
  }
  return pins[source];
}

export function hasPaletteCache(source) {
  try { return localStorage.getItem(cacheKey(source)) !== null; }
  catch { return false; }
}

function convert(source, raw, pin) {
  if (raw.version !== pin.version) throw Error('色板版本与工具清单不同');
  const groups = source === 'hkia' ? raw.groups : raw.colors;
  const rows = groups.map(group => {
    const samples = source === 'hkia' ? group.samples : [group];
    const entries = samples.map(sample => ({
      source, id: group.id, name: group.name, version: pin.version, sha256: pin.sha256,
      step: sample.marker ?? 'single', hex: sample.hex, rgb: sample.rgb,
      sourceRole: sample.role ?? '独色', category: group.cat ?? group.family,
      ...(group.source_sha256 ? {sampleSource: group.source, sourceImageSha256: group.source_sha256,
        samplePoint: sample.xy_original, region: group.region} : {})
    }));
    return {id: group.id, name: group.name, entries, searchText:
      [group.id, group.name, group.cat, group.family, group.region, group.pantone,
       ...samples.map(sample => sample.hex)].filter(Boolean).join(' ').toLowerCase()};
  });
  return {source, version: pin.version, sha256: pin.sha256, rows};
}

const messages = {
  offline: '本机色板站 8322 离线',
  changed: '上游内容指纹已变更，需重新核对版本',
  'upstream-error': '本机色板站未提供此数据集',
  'invalid-feed': '色板站返回的内容类型异常',
  'oversize-feed': '色板数据超过读取上限'
};

/** Fetch a reviewed source, or explicitly open this browser's verified copy. */
export async function loadPalette(source, {cached = false} = {}) {
  const pin = await sourcePin(source);
  let body;
  if (cached) {
    try { body = localStorage.getItem(cacheKey(source)); } catch { /* storage disabled */ }
    if (!body) throw Error('此浏览器没有该数据集的缓存');
  } else {
    const url = new URL('../api/palettes/' + source, import.meta.url);
    const response = await fetch(url, {cache: 'no-store'});
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      const detail = await response.json().catch(() => ({}));
      const suffix = detail.observedSha256 ? ' · ' + detail.observedSha256 :
        detail.httpStatus ? ' · HTTP ' + detail.httpStatus : '';
      throw Error((messages[detail.status] ?? '此服务未提供色板接口，可用 python serve.py 启动') + suffix);
    }
    body = await response.text();
  }
  if (!globalThis.crypto?.subtle) throw Error('浏览器需要本机回环地址或 HTTPS 才能校验色板指纹');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)));
  const sha = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  if (sha !== pin.sha256) throw Error((cached ? '缓存' : '接收内容') + '的指纹与工具清单不同');
  const result = convert(source, JSON.parse(body), pin);
  if (!cached) {
    try { localStorage.setItem(cacheKey(source), body); } catch { /* optional cache */ }
  }
  return {...result, cached};
}

export function searchPalette(palette, query = '') {
  const term = query.trim().toLowerCase();
  return palette.rows.filter(row => row.searchText.includes(term));
}

/** Look up exactly one source ID, number and light/middle/dark or single step. */
export function findPaletteEntry(palette, id, step) {
  return palette.rows.find(row => row.id === id)?.entries.find(entry => entry.step === step) ?? null;
}

/** Preserve the independently sampled anchors and their original image coordinates. */
export function findPaletteTones(palette, id) {
  if (palette?.source !== 'hkia') return null;
  const row = palette.rows.find(row => row.id === id);
  if (!row) return null;
  const steps = ['L', 'M', 'D'].map(step => row.entries.find(entry => entry.step === step));
  if (steps.some(entry => !entry)) return null;
  return {...steps[1], step: 'L/M/D',
    tones: Object.fromEntries(steps.map(entry => [entry.step, entry.hex])), steps};
}
