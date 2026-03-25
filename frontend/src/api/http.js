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
    // #region agent log
    try {
      fetch(
        "http://127.0.0.1:7932/ingest/62c69b65-781f-4096-9acb-706ba4eba44f",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "dddf25",
          },
          body: JSON.stringify({
            sessionId: "dddf25",
            location: "api/http.js:responseInterceptor",
            message: "Axios response error",
            data: {
              status: err?.response?.status,
              reqUrl: err?.config?.url || "",
              isAuthPublic: isAuthPublicPath(err?.config?.url || ""),
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {})
    } catch {
      // ignore logging errors
    }
    // #endregion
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
