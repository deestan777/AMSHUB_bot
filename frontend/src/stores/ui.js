import { defineStore } from "pinia"
import { ref } from "vue"

function applyTheme(t) {
  if (typeof document === "undefined") return
  document.documentElement.setAttribute("data-theme", t)
}

export const useUiStore = defineStore("ui", () => {
  const stored =
    typeof localStorage !== "undefined" ? localStorage.getItem("ams_theme") : null
  const theme = ref(stored === "light" ? "light" : "dark")

  function setTheme(t) {
    theme.value = t === "light" ? "light" : "dark"
    localStorage.setItem("ams_theme", theme.value)
    applyTheme(theme.value)
  }

  function toggleTheme() {
    setTheme(theme.value === "dark" ? "light" : "dark")
  }

  applyTheme(theme.value)

  return { theme, setTheme, toggleTheme }
})
