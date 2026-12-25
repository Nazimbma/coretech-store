import { get, list, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import seed from './seed.js';

export const categories = {
  chargers: ['⚡', 'from-amber-400/25 to-orange-500/20'],
  powerbank: ['🔋', 'from-emerald-400/25 to-teal-500/20'],
  airpods: ['🎧', 'from-sky-400/25 to-blue-600/20'],
  casque: ['🎵', 'from-blue-500/30 to-indigo-600/25'],
  accessories: ['📱', 'from-cyan-400/25 to-blue-500/20'],
  misc: ['⌚', 'from-orange-400/25 to-red-500/20'],
  speakers: ['🔊', 'from-blue-500/25 to-cyan-500/20'],
  cameras: ['📷', 'from-indigo-400/25 to-violet-500/20']
};

export async function readCatalog() {
  const prefix = process.env.VERCEL_ENV === 'preview' ? 'design-preview/catalog/' : 'catalog/';
  const current = await readCatalogPrefix(prefix);
  if (current) return current;
  if (prefix !== 'catalog/') {
    const live = await readCatalogPrefix('catalog/');
    if (live) return live;
  }
  return { revision: 'seed-v1', products: structuredClone(seed) };
}

async function readCatalogPrefix(prefix) {
  let cursor, latest;
  do {
    const page = await list({ prefix, cursor });
    for (const blob of page.blobs) {
      if (!latest || blob.pathname > latest.pathname) latest = blob;
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  if (!latest) return null;
  const result = await get(latest.pathname, { access: 'public' });
  if (!result || result.statusCode !== 200 || !result.stream) throw new Error('Catalog unavailable');
  return await new Response(result.stream).json();
}

export async function writeCatalog(products) {
  const revision = randomUUID();
  const stamp = String(Date.now()).padStart(13, '0');
  const prefix = process.env.VERCEL_ENV === 'preview' ? 'design-preview/catalog/' : 'catalog/';
  await put(prefix + stamp + '-' + revision + '.json',
    JSON.stringify({ revision, products }), {
      access: 'public', contentType: 'application/json', addRandomSuffix: false,
      cacheControlMaxAge: 31536000
    });
  return revision;
}

export function validateProduct(input, existing) {
  const clean = (v, max) => {
    if (typeof v !== 'string' || v.length > max || /[<>"\u0000-\u001f]/.test(v)) throw new Error('Invalid text');
    return v.trim();
  };
  const name = clean(input.name, 100);
  const spec = clean(input.spec || '', 150);
  const description = clean(input.description || '', 1000);
  const badge = clean(input.badge || '', 40);
  const category = input.category;
  const price = Number(input.price);
  if (!name || !Object.hasOwn(categories, category) || !Number.isSafeInteger(price) || price < 1 || price > 100000000) throw new Error('Invalid product');
  const highlights = Array.isArray(input.highlights) ? input.highlights.slice(0, 8).map(v => clean(v, 120)).filter(Boolean) : [];
  if (input.variants != null && (!Array.isArray(input.variants) || input.variants.length > 12)) throw new Error('Invalid variants');
  const variants = (input.variants || []).map(v => {
    const name = clean(v.name, 40), hex = String(v.hex || ''), stock = Number(v.stock);
    if (!name || !/^#[0-9a-f]{6}$/i.test(hex) || !Number.isSafeInteger(stock) || stock < 0 || stock > 9999) throw new Error('Invalid variant');
    return { name, hex, stock };
  });
  if (new Set(variants.map(v => v.name.toLowerCase())).size !== variants.length) throw new Error('Duplicate variant');
  const [icon, color] = categories[category];
  return { id: existing?.id, category, name, spec, description, highlights, price,
    rating: existing?.rating || 0, badge, icon, color, variants, ...(existing?.image ? { image: existing.image } : {}) };
}

export async function uploadImage(data) {
  if (typeof data !== 'string') throw new Error('Invalid image');
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!m) throw new Error('Invalid image');
  const bytes = Buffer.from(m[2], 'base64');
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw new Error('Image too large');
  const kind = m[1];
  const valid = kind === 'jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : kind === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!valid) throw new Error('Invalid image');
  const prefix = process.env.VERCEL_ENV === 'preview' ? 'design-preview/products/' : 'products/';
  const blob = await put(prefix + randomUUID() + '.' + (kind === 'jpeg' ? 'jpg' : kind), bytes,
    { access: 'public', contentType: 'image/' + kind, addRandomSuffix: false });
  return blob.url;
}

