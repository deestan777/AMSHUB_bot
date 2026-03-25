/** Прапори та короткі мітки для лідів (веб + Telegram) */

export type LeadDisplayInfo = {
  /** ISO2 з поля geo / IP-країна тощо */
  geoCode: string | null
  /** ISO2 з префікса телефону */
  phoneCode: string | null
  /** Мова інтерфейсу (нормалізована) */
  langCode: string | null
  landingLangCode: string | null
  geoFlag: string
  phoneFlag: string
  langFlag: string
  landingLangFlag: string
  /** Короткий рядок UTM для підказки */
  utmSummary: string
  /** Ключ іконки джерела (utm_source) для веб-таблиці; null якщо немає */
  utmIconKey: string | null
  /** Підказка для іконки джерела */
  utmIconTitle: string
  /** Ключ іконки браузера з userAgent; null якщо немає UA */
  browserIconKey: string | null
  /** Підказка (коротка назва + повний UA) */
  browserIconTitle: string
  /** Текстовий рядок для TG / консолі */
  flagsLine: string
}

export const PHONE_PREFIX_TO_ISO2: [string, string][] = [
  ["380", "UA"],
  ["48", "PL"],
  ["49", "DE"],
  ["44", "GB"],
  ["39", "IT"],
  ["34", "ES"],
  ["33", "FR"],
  ["31", "NL"],
  ["46", "SE"],
  ["41", "CH"],
  ["43", "AT"],
  ["420", "CZ"],
  ["421", "SK"],
  ["359", "BG"],
  ["40", "RO"],
  ["36", "HU"],
  ["351", "PT"],
  ["30", "GR"],
  ["972", "IL"],
  ["971", "AE"],
  ["90", "TR"],
  ["7", "RU"],
  ["81", "JP"],
  ["86", "CN"],
  ["91", "IN"],
  ["55", "BR"],
  ["52", "MX"],
  ["1", "US"],
]

/** Мапа мови (BCP47 primary) → умовна країна для фільтрів / прапорців */
export const LANG_TO_ISO2: Record<string, string> = {
  uk: "UA",
  ua: "UA",
  en: "US",
  ru: "RU",
  de: "DE",
  pl: "PL",
  fr: "FR",
  es: "ES",
  it: "IT",
  pt: "PT",
  nl: "NL",
  cs: "CZ",
  sk: "SK",
  ro: "RO",
  hu: "HU",
  bg: "BG",
  el: "GR",
  tr: "TR",
  ar: "AE",
  ja: "JP",
  zh: "CN",
}

/**
 * SQL-вираз: BCP47 primary з JSON-поля → ISO2 країни (як у langToIso2).
 * fieldSql — фрагмент на кшталт lead."additionalData"->>'lang'
 */
export function buildSqlLangFieldToIso2(fieldSql: string): string {
  const inner = `LOWER(SPLIT_PART(BTRIM(COALESCE(${fieldSql}, '')), '-', 1))`
  const whens = Object.entries(LANG_TO_ISO2)
    .map(
      ([lang, iso]) =>
        `WHEN ${inner} = '${lang.replace(/'/g, "''")}' THEN '${iso}'`,
    )
    .join(" ")
  return `(CASE ${whens} ELSE NULL END)`
}

export function flagEmojiFromIso2(iso2: string | null | undefined): string {
  if (!iso2 || iso2.length !== 2) {
    return ""
  }
  const u = iso2.toUpperCase()
  if (!/^[A-Z]{2}$/.test(u)) {
    return ""
  }
  const A = 0x1f1e6
  return String.fromCodePoint(
    A + u.charCodeAt(0) - 65,
    A + u.charCodeAt(1) - 65,
  )
}

function normalizeGeoToIso2(geo: unknown): string | null {
  if (geo == null) {
    return null
  }
  const s = String(geo).trim()
  if (!s) {
    return null
  }
  const two = s.slice(0, 2).toUpperCase()
  if (/^[A-Z]{2}$/.test(two)) {
    return two
  }
  const m = s.match(/\b([A-Za-z]{2})\b/)
  if (m && /^[A-Za-z]{2}$/.test(m[1])) {
    return m[1].toUpperCase()
  }
  return null
}

export function iso2FromPhone(phone: string | null | undefined): string | null {
  if (!phone || typeof phone !== "string") {
    return null
  }
  const d = phone.replace(/\D/g, "")
  if (!d) {
    return null
  }
  for (const [prefix, iso] of PHONE_PREFIX_TO_ISO2) {
    if (d.startsWith(prefix)) {
      return iso
    }
  }
  return null
}

function normalizeLang(lang: unknown): string | null {
  if (lang == null) {
    return null
  }
  const s = String(lang).trim().toLowerCase()
  if (!s) {
    return null
  }
  const base = s.split(/[-_]/)[0]
  return base || null
}

function langToIso2(lang: string | null): string | null {
  if (!lang) {
    return null
  }
  return LANG_TO_ISO2[lang] ?? null
}

function utmSummaryFromAdditional(
  a: Record<string, unknown> | null | undefined,
): string {
  if (!a || typeof a !== "object") {
    return ""
  }
  const src = a.utmSource != null ? String(a.utmSource) : ""
  const med = a.utmMedium != null ? String(a.utmMedium) : ""
  const camp = a.utmCampaign != null ? String(a.utmCampaign) : ""
  const parts = [src, med].filter(Boolean)
  let s = parts.join(" / ")
  if (camp && camp.length <= 24) {
    s = s ? `${s} · ${camp}` : camp
  } else if (camp) {
    s = s ? `${s} · ${camp.slice(0, 22)}…` : camp.slice(0, 24)
  }
  return s
}

/** Ключі збігаються з `LeadTrafficBadges.vue` на фронті */
export function utmSourceToIconKey(raw: unknown): string | null {
  if (raw == null) {
    return null
  }
  const s = String(raw).trim().toLowerCase()
  if (!s) {
    return null
  }
  const compact = s.replace(/\s+/g, "")
  const test = (re: RegExp) => re.test(compact) || re.test(s)

  if (test(/tiktok|ttclid|tt_/)) {
    return "tiktok"
  }
  if (test(/instagram|igsh|ig_/)) {
    return "instagram"
  }
  if (test(/linkedin|li_ads|lnkd/)) {
    return "linkedin"
  }
  if (test(/youtube|yt_|youtubeads/)) {
    return "youtube"
  }
  if (test(/pinterest|pin_/)) {
    return "pinterest"
  }
  if (test(/snapchat|snap_/)) {
    return "snapchat"
  }
  if (test(/reddit|rdt_/)) {
    return "reddit"
  }
  if (test(/telegram|t\.me/)) {
    return "telegram"
  }
  if (test(/whatsapp|wa\.me/)) {
    return "whatsapp"
  }
  if (test(/yandex|ya\.ru/)) {
    return "yandex"
  }
  if (test(/bing|msn\.com/)) {
    return "bing"
  }
  if (test(/google|gclid|googleads|adwords|dv360|dbm/)) {
    return "google"
  }
  if (test(/facebook|fbclid|fb_|fbc|^fb$|_fb_|^meta$|^meta_|_meta$/)) {
    return "facebook"
  }
  if (test(/twitter|t\.co|tw_|^x\.com|\.x\.com/)) {
    return "twitter"
  }
  if (test(/(^|[-_/])email([-_/]|$)|e-mail|newsletter/)) {
    return "email"
  }
  return "generic"
}

export function browserIconKeyFromUserAgent(ua: unknown): {
  key: string | null
  shortLabel: string
} {
  if (ua == null) {
    return { key: null, shortLabel: "" }
  }
  const s = String(ua).trim()
  if (!s) {
    return { key: null, shortLabel: "" }
  }
  const u = s
  let short = "Browser"
  let key: string | null = "generic"

  if (/Edg\//i.test(u)) {
    key = "edge"
    short = "Edge"
  } else if (/OPR\/|Opera/i.test(u)) {
    key = "opera"
    short = "Opera"
  } else if (/Brave/i.test(u)) {
    key = "brave"
    short = "Brave"
  } else if (/SamsungBrowser/i.test(u)) {
    key = "samsung"
    short = "Samsung Internet"
  } else if (/Chrome\//i.test(u) && !/Edg\//i.test(u)) {
    key = "chrome"
    short = "Chrome"
  } else if (/Firefox\//i.test(u)) {
    key = "firefox"
    short = "Firefox"
  } else if (/Safari/i.test(u) && !/Chrome/i.test(u)) {
    key = "safari"
    short = "Safari"
  } else if (/MSIE |Trident\//i.test(u)) {
    key = "ie"
    short = "IE"
  }

  return { key, shortLabel: short }
}

export function buildLeadDisplayInfo(lead: {
  phone?: string | null
  additionalData?: Record<string, unknown> | null
}): LeadDisplayInfo {
  const a = lead.additionalData ?? null
  const geoCode =
    normalizeGeoToIso2(a?.geo) ??
    normalizeGeoToIso2(a?.country) ??
    null
  const phoneCode = iso2FromPhone(lead.phone ?? undefined)
  const langRaw = normalizeLang(a?.lang)
  const landRaw = normalizeLang(a?.landingLang)
  const langCode = langRaw
  const landingLangCode = landRaw
  const langIso = langToIso2(langRaw)
  const landIso = langToIso2(landRaw)

  const geoFlag = flagEmojiFromIso2(geoCode)
  const phoneFlag = flagEmojiFromIso2(phoneCode)
  const langFlag = flagEmojiFromIso2(langIso)
  const landingLangFlag = flagEmojiFromIso2(landIso)

  const utmSummary = utmSummaryFromAdditional(a)
  const utmRaw =
    a?.utmSource != null && String(a.utmSource).trim() !== ""
      ? String(a.utmSource).trim()
      : ""
  const utmIconKey = utmSourceToIconKey(a?.utmSource)
  const utmIconTitle = utmRaw
    ? utmSummary
      ? `utm_source: ${utmRaw} · ${utmSummary}`
      : `utm_source: ${utmRaw}`
    : ""

  const uaStr =
    a?.userAgent != null && String(a.userAgent).trim() !== ""
      ? String(a.userAgent).trim()
      : ""
  const browserParsed = browserIconKeyFromUserAgent(uaStr || null)
  const browserIconKey = uaStr ? browserParsed.key : null
  const browserIconTitle = uaStr
    ? `${browserParsed.shortLabel}\n${uaStr}`
    : ""

  const seen = new Set<string>()
  const em: string[] = []
  const push = (f: string) => {
    if (f && !seen.has(f)) {
      seen.add(f)
      em.push(f)
    }
  }
  push(geoFlag)
  push(phoneFlag)
  push(langFlag)
  push(landingLangFlag)
  const flagsLine = em.length ? em.join(" ") : "—"

  return {
    geoCode,
    phoneCode,
    langCode,
    landingLangCode,
    geoFlag,
    phoneFlag,
    langFlag,
    landingLangFlag,
    utmSummary,
    utmIconKey,
    utmIconTitle,
    browserIconKey,
    browserIconTitle,
    flagsLine,
  }
}
