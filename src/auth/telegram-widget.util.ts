import * as crypto from "crypto"

/** TELEGRAM_ADMIN_IDS з .env — той самий формат, що й для бота. */
export function parseTelegramAdminIdsFromEnv(): number[] {
  const raw = (process.env.TELEGRAM_ADMIN_IDS ?? "").trim()
  if (!raw) {
    return []
  }
  const ids: number[] = []
  for (let part of raw.split(",")) {
    part = part.trim().replace(/^['"]+|['"]+$/g, "")
    const hash = part.indexOf("#")
    if (hash >= 0) {
      part = part.slice(0, hash).trim()
    }
    if (!/^\d+$/.test(part)) {
      continue
    }
    const n = parseInt(part, 10)
    if (!Number.isNaN(n)) {
      ids.push(n)
    }
  }
  return ids
}

/**
 * Перевірка підпису Telegram Login Widget
 * https://core.telegram.org/widgets/login#checking-authorization
 */
export function verifyTelegramLoginWidget(
  fields: Record<string, string>,
  botToken: string,
): boolean {
  const hash = fields.hash
  if (!hash || !botToken) {
    return false
  }
  const pairs = Object.entries(fields).filter(([k]) => k !== "hash")
  const dataCheckString = pairs
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n")
  const secretKey = crypto.createHash("sha256").update(botToken).digest()
  const hmac = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex")
  return hmac === hash
}

/** auth_date не старіший за maxAgeSec (типово 86400). */
export function isTelegramAuthDateFresh(
  authDateStr: string,
  maxAgeSec = 86400,
): boolean {
  const t = parseInt(authDateStr, 10)
  if (Number.isNaN(t)) {
    return false
  }
  const now = Math.floor(Date.now() / 1000)
  return now - t >= 0 && now - t <= maxAgeSec
}
