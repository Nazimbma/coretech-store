export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('Missing Telegram environment variables');
    return res.status(500).json({ ok: false });
  }

  const b = req.body || {};
  const clean = (v, max = 100) => String(v ?? '').trim().slice(0, max);
  const items = Array.isArray(b.items) ? b.items.slice(0, 30) : [];

  if (!clean(b.name) || !/^0[567][0-9]{8}$/.test(clean(b.phone)) || !items.length) {
    return res.status(400).json({ ok: false, error: 'بيانات ناقصة' });
  }

  let subtotal = 0;
  const lines = items.map((i) => {
    const qty = Math.max(1, parseInt(i.qty, 10) || 1);
    const price = Math.max(0, Number(i.price) || 0);
    subtotal += qty * price;
    return `• ${clean(i.name, 80)} × ${qty} = ${qty * price} د.ج`;
  });
  const shipping = Math.max(0, Number(b.shipping) || 0);

  const text = [
    '🛒 طلب جديد - core Tech',
    '',
    `👤 ${clean(b.name)}`,
    `📞 ${clean(b.phone)}`,
    `📍 ${clean(b.wilaya)} - ${clean(b.commune)}`,
    `🏠 ${clean(b.address, 300) || '—'}`,
    `🚚 ${b.delivery === 'office' ? 'إلى المكتب' : 'إلى المنزل'}`,
    '',
    ...lines,
    '',
    `التوصيل: ${shipping} د.ج`,
    `💰 الإجمالي: ${subtotal + shipping} د.ج`,
  ].join('\n');

  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    const data = await r.json();
    if (!data.ok) {
      console.error('Telegram error:', data.description);
      return res.status(502).json({ ok: false });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Send failed:', err.message);
    return res.status(502).json({ ok: false });
  }
}
