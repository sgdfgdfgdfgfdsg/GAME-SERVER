export function createCreatorCodeTelegramWebhookSender({ webhookUrl, secret, fetchImpl = fetch }) {
  const baseUrl = String(webhookUrl || "").replace(/\/$/, "");
  const configured = /^https:\/\//.test(baseUrl) && typeof secret === "string" && secret.length >= 32;

  return async function sendCreatorCodeTelegramMessage(job) {
    if (!configured) throw new Error("creator_code_telegram_webhook_not_configured");
    const response = await fetchImpl(baseUrl + "/internal/creator-codes/activation", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + secret,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        activationId: job.id,
        code: job.code,
        authorName: job.authorName,
        authorType: job.authorType,
        playerName: job.playerName,
        steamId64: job.steamId64,
        activatedAt: job.activatedAt,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.ok !== true) throw new Error("creator_code_telegram_delivery_failed");
    return result;
  };
}
