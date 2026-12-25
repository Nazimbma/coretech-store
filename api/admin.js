import { readCatalog, writeCatalog, validateProduct, uploadImage } from '../lib/catalog.js';
import { passwordMatches, sessionCookie, validSession, sameOrigin, clearCookie } from '../lib/auth.js';
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    if (!validSession(req)) return res.status(401).json({ ok: false });
    try { return res.status(200).json({ ok: true, ...await readCatalog() }); }
    catch { return res.status(503).json({ ok: false, error: 'تعذر تحميل المنتجات' }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (!sameOrigin(req) || !String(req.headers['content-type'] || '').startsWith('application/json'))
    return res.status(403).json({ ok: false });
  const body = req.body || {};
  if (body.action === 'login') {
    if (!passwordMatches(body.password)) return res.status(401).json({ ok: false, error: 'كلمة المرور غير صحيحة' });
    res.setHeader('Set-Cookie', sessionCookie());
    return res.status(200).json({ ok: true });
  }
  if (!validSession(req)) return res.status(401).json({ ok: false, error: 'سجل الدخول مجددًا' });
  if (body.action === 'logout') {
    res.setHeader('Set-Cookie', clearCookie);
    return res.status(200).json({ ok: true });
  }
  try {
    const current = await readCatalog();
    if (body.revision !== current.revision)
      return res.status(409).json({ ok: false, error: 'تغيرت القائمة. حدّث الصفحة وحاول مجددًا' });
    let products = current.products;
    if (body.action === 'save') {
      const input = body.product || {};
      const existing = input.id == null ? null : products.find(p => p.id === input.id);
      if (input.id != null && !existing) return res.status(404).json({ ok: false });
      let product;
      try { product = validateProduct(input, existing); }
      catch { return res.status(400).json({ ok: false, error: 'تحقق من الاسم والسعر والبيانات' }); }
      if (!existing) product.id = Math.max(Date.now(), Math.max(0, ...products.map(p => p.id)) + 1);
      if (body.image) {
        try { product.image = await uploadImage(body.image); }
        catch { return res.status(400).json({ ok: false, error: 'تعذر رفع الصورة. استخدم JPG أو PNG أو WebP حتى 2 ميغابايت' }); }
      }
      products = existing ? products.map(p => p.id === existing.id ? product : p) : [...products, product];
    } else if (body.action === 'delete') {
      if (!products.some(p => p.id === body.id)) return res.status(404).json({ ok: false });
      products = products.filter(p => p.id !== body.id);
    } else return res.status(400).json({ ok: false });
    const revision = await writeCatalog(products);
    return res.status(200).json({ ok: true, revision, products });
  } catch (e) {
    console.error('Admin operation failed:', e.message);
    return res.status(503).json({ ok: false, error: 'تعذر حفظ التغييرات، حاول مجددًا' });
  }
}

