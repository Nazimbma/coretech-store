import { readCatalog } from '../lib/catalog.js';
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false });
  try {
    const catalog = await readCatalog();
    return res.status(200).json({ ok: true, products: catalog.products });
  } catch (e) {
    console.error('Catalog read failed:', e.message);
    return res.status(503).json({ ok: false });
  }
}

