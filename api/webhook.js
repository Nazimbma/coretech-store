export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true, message: "Webhook endpoint is live" });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const update = req.body;

  try {
    const message = update?.message || update?.edited_message;
    const chatId = message?.chat?.id;
    const text = message?.text;

    if (chatId && text) {
      let reply = `وصلت رسالتك: ${text}`;

      if (text === "/start") {
        reply = "أهلاً بك! البوت يعمل بنجاح عبر Vercel.";
      }

      if (token) {
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: reply,
          }),
        });
      }
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return res.status(500).json({ ok: false, error: "Internal Server Error" });
  }
}
