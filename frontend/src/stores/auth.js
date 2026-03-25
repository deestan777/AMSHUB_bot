import { defineStore } from "pinia"
import { ref, computed } from "vue"

const STORAGE_KEY = "ams_access"
const REFRESH_KEY = "ams_refresh"
const USER_KEY = "ams_user"

export const useAuthStore = defineStore("auth", () => {
  const accessToken = ref(localStorage.getItem(STORAGE_KEY) || "")
  const refreshToken = ref(localStorage.getItem(REFRESH_KEY) || "")
  let initialUser = null
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (raw) initialUser = JSON.parse(raw)
  } catch {
    initialUser = null
  }
  const user = ref(initialUser)

  const isLoggedIn = computed(() => !!accessToken.value)

  const isAdmin = computed(() => user.value?.role === "admin")

  /** Баєр: доступ до розділів FB/GA з профілю; адмін завжди обидва. */
  const buyerFbEnabled = computed(
    () => isAdmin.value || user.value?.buyerFbEnabled !== false,
  )
  const buyerGoogleEnabled = computed(
    () => isAdmin.value || user.value?.buyerGoogleEnabled !== false,
  )
  const buyerNoSourceEnabled = computed(
    () => isAdmin.value || user.value?.buyerNoSourceEnabled !== false,
  )

  const userName = computed(() => {
    if (!user.value) return ""
    return user.value.name || user.value.email || "Користувач"
  })

  function setSession(payload) {
    const at = payload?.access_token
    if (!at || typeof at !== "string") {
      throw new Error("Некоректна відповідь сервера: немає access_token")
    }
    accessToken.value = at
    refreshToken.value =
      typeof payload.refresh_token === "string" ? payload.refresh_token : ""
    user.value = payload.user || null
    localStorage.setItem(STORAGE_KEY, at)
    if (refreshToken.value) {
      localStorage.setItem(REFRESH_KEY, refreshToken.value)
    }
    if (user.value) {
      localStorage.setItem(USER_KEY, JSON.stringify(user.value))
    }
  }

  function clear() {
    accessToken.value = ""
    refreshToken.value = ""
    user.value = null
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
  }

  function loadFromStorage() {
    const t = localStorage.getItem(STORAGE_KEY)
    if (t) accessToken.value = t
    const r = localStorage.getItem(REFRESH_KEY)
    if (r) refreshToken.value = r
    try {
      const raw = localStorage.getItem(USER_KEY)
      if (raw) user.value = JSON.parse(raw)
    } catch {
      user.value = null
    }
  }

  /** Оновити поля поточного користувача після PATCH профілю / аватара */
  function patchUser(partial) {
    if (!user.value || !partial || typeof partial !== "object") return
    user.value = { ...user.value, ...partial }
    localStorage.setItem(USER_KEY, JSON.stringify(user.value))
  }

  return {
    accessToken,
    refreshToken,
    user,
    isLoggedIn,
    isAdmin,
    buyerFbEnabled,
    buyerGoogleEnabled,
    buyerNoSourceEnabled,
    userName,
    setSession,
    clear,
    loadFromStorage,
    patchUser,
  }
})
