import { BadRequestException } from "@nestjs/common"

/** Як у validation.js (email) */
const EMAIL_RE =
  /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/

/** Нормалізуємо телефон до + і цифр для перевірки префіксів (блок +380, +7 як на лендах) */
export function normalizePhoneForBlockCheck(phone: string): string {
  const t = (phone || "").trim()
  if (!t) return ""
  const withPlus = t.startsWith("+") ? t : `+${t.replace(/^\+/, "")}`
  const digits = withPlus.replace(/\D/g, "")
  return digits.length ? `+${digits}` : ""
}

export function isPhoneBlockedByLandingRules(phone: string): boolean {
  const n = normalizePhoneForBlockCheck(phone)
  if (!n || n.length < 4) return false
  if (n.startsWith("+380")) return true
  if (n.startsWith("+7")) return true
  return false
}

export function assertLandingLeadValid(input: {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
}): void {
  const fn = (input.firstName || "").trim()
  const ln = (input.lastName || "").trim()
  const em = (input.email || "").trim()
  const ph = (input.phone || "").trim()

  if (fn.length < 2) {
    throw new BadRequestException("firstName: мінімум 2 символи")
  }
  if (ln.length < 2) {
    throw new BadRequestException("lastName: мінімум 2 символи")
  }
  if (!em || !EMAIL_RE.test(em)) {
    throw new BadRequestException("email: некоректний формат")
  }
  if (!ph || ph.length < 6) {
    throw new BadRequestException("phone: занадто короткий")
  }
  if (isPhoneBlockedByLandingRules(ph)) {
    throw new BadRequestException(
      "phone: номер недоступний для реєстрації (обмеження як на лендингу)",
    )
  }
}
