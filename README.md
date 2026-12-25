# Core Tech

لوحة إدارة المنتجات متاحة على `/admin.html`.

يتطلب النشر على Vercel إعداد `ADMIN_PASSWORD` و`BLOB_READ_WRITE_TOKEN`، بالإضافة إلى `TELEGRAM_BOT_TOKEN` و`TELEGRAM_CHAT_ID` لاستلام الطلبات. احفظ القيم في إعدادات Vercel ولا تضعها في المستودع.

المنتجات والصور المحفوظة في لوحة الإدارة مخزنة في Vercel Blob. القائمة الابتدائية موجودة في `lib/seed.js` وتستخدم قبل أول تعديل.
