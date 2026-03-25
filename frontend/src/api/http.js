import axios from "axios"
import { unref } from "vue"
import { useAuthStore } from "../stores/auth"

const api = axios.create({
  baseURL: "",
  headers: { "Content-Type": "application/json" },
})

api.interceptors.request.use((config) => {
  const auth = useAuthStore()
  const token = unref(auth.accessToken)
  if (token && typeof token === "string") {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

function isAuthPublicPath(url) {
  if (!url) return false
  return (
    url.includes("/auth/login") ||
    url.includes("/auth/register") ||
    url.includes("/auth/telegram") ||
    url.includes("/auth/refresh")
  )
}

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status
    const reqUrl = err.config?.url || ""
    if (status === 401 && !isAuthPublicPath(reqUrl)) {
      const auth = useAuthStore()
      auth.clear()
      if (typeof window !== "undefined" && !window.location.hash.includes("login")) {
        window.location.hash = "#/login"
      }
    }
    return Promise.reject(err)
  },
)

export default api
