import { readCatalog } from '../lib/catalog.js';
import shippingRates from '../lib/shipping.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const token = process.env.TELEGRAM_BOT_TOKEN, chatId = process.env.TELEGRAM_CHAT_ID;
  const b = req.body || {};
  const clean = (v, n = 100) => String(v ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, n);
  const rate = shippingRates.find(w => w.name === b.wilaya);
  if (!clean(b.name) || !/^0[567][0-9]{8}$/.test(clean(b.phone)) || !rate ||
      !['home', 'office'].includes(b.delivery) || !Array.isArray(b.items) ||
      !b.items.length || b.items.length > 20) return res.status(400).json({ ok: false });
  try {
    const { products } = await readCatalog();
    let subtotal = 0;
    const lines = [];
    const quantities = new Map();
    for (const item of b.items) {
      const product = products.find(p => item.id != null ? p.id === item.id : p.name === item.name);
      const qty = Number(item.qty);
      if (!product || !Number.isSafeInteger(qty) || qty < 1 || qty > 99)
        return res.status(400).json({ ok: false, error: 'المنتج غير متوفر' });
      const variants = Array.isArray(product.variants) ? product.variants : [];
      const variant = variants.find(v => v.name === item.variant);
      if (variants.length && (!variant || variant.stock < 1))
        return res.status(400).json({ ok: false, error: 'اختر لونًا متوفرًا' });
      const key = JSON.stringify([product.id, variant?.name || '']);
      const total = (quantities.get(key) || 0) + qty;
      quantities.set(key, total);
      if (variant && total > variant.stock) return res.status(400).json({ ok: false, error: 'الكمية غير متوفرة' });
      subtotal += product.price * qty;
      lines.push('• ' + product.name + (variant ? ' — ' + variant.name : '') + ' × ' + qty + ' = ' + product.price * qty + ' د.ج');
    }
    if (process.env.VERCEL_ENV === 'preview' || b.preview === true) return res.status(200).json({ ok: true, preview: true });
    if (!token || !chatId) return res.status(503).json({ ok: false });
    const shipping = rate[b.delivery];
    const text = ['🛒 طلب جديد - core Tech', '', '👤 ' + clean(b.name), '📞 ' + clean(b.phone),
      '📍 ' + clean(b.wilaya) + ' - ' + clean(b.commune), '🏠 ' + (clean(b.address, 300) || '—'),
      '🚚 ' + (b.delivery === 'office' ? 'إلى المكتب' : 'إلى المنزل'), '', ...lines, '',
      'التوصيل: ' + shipping + ' د.ج', '💰 الإجمالي: ' + (subtotal + shipping) + ' د.ج'].join('\n');
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) })
    });
    const result = await response.json();
    if (!result.ok) return res.status(502).json({ ok: false });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Order failed:', e.name);
    return res.status(503).json({ ok: false });
  }
}

