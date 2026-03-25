import { createI18n } from "vue-i18n"
import en from "../locales/en.json"
import uk from "../locales/uk.json"
import de from "../locales/de.json"
import ru from "../locales/ru.json"
import ka from "../locales/ka.json"

const SUPPORTED = ["uk", "en", "de", "ru", "ka"]

function initialLocale() {
  if (typeof localStorage === "undefined") return "uk"
  const s = localStorage.getItem("ams_locale")
  return SUPPORTED.includes(s) ? s : "uk"
}

const locale = initialLocale()
if (typeof document !== "undefined") {
  document.documentElement.lang = locale
}

export const i18n = createI18n({
  legacy: false,
  locale,
  fallbackLocale: "en",
  messages: { en, uk, de, ru, ka },
})

export function setAppLocale(lc) {
  const next = SUPPORTED.includes(lc) ? lc : "en"
  const g = i18n.global
  if (typeof g.locale === "string") {
    g.locale = next
  } else if (g.locale && "value" in g.locale) {
    g.locale.value = next
  }
  localStorage.setItem("ams_locale", next)
  if (typeof document !== "undefined") {
    document.documentElement.lang = next
  }
}

export { SUPPORTED }
