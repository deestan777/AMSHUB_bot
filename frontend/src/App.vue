<template>
  <div class="app-root">
    <div ref="stickyStackRef" class="ams-sticky-stack">
      <header class="topbar">
        <div class="topbar-row">
          <h1 class="ams-btn-anim">{{ t("app.title") }}</h1>
          <div v-if="auth.isLoggedIn" class="topbar-controls">
            <div class="dropdown-wrap">
              <button
                type="button"
                class="topbar-pill topbar-pill--icon ams-btn-anim"
                :aria-expanded="settingsOpen"
                :aria-label="t('common.settings')"
                @click.stop="toggleSettings"
              >
                <span class="gear" aria-hidden="true">⚙</span>
              </button>
              <div v-if="settingsOpen" class="dropdown-panel settings-panel" role="menu">
                <label class="ctl">
                  <span class="ctl-label">{{ t("common.language") }}</span>
                  <select class="ctl-select" :value="locale" @change="onLang($event.target.value)">
                    <option v-for="o in langOptions" :key="o.value" :value="o.value">
                      {{ o.label }}
                    </option>
                  </select>
                </label>
                <button
                  type="button"
                  class="btn ghost block ams-btn-anim theme-row"
                  @click="ui.toggleTheme(); settingsOpen = false"
                >
                  {{ ui.theme === "dark" ? t("common.themeLight") : t("common.themeDark") }}
                  <span class="theme-ico" aria-hidden="true">{{ ui.theme === "dark" ? "☀" : "☾" }}</span>
                </button>
              </div>
            </div>

            <div class="dropdown-wrap">
              <button
                type="button"
                class="btn profile-trigger ghost ams-btn-anim"
                :aria-expanded="profileOpen"
                :aria-label="t('nav.profile')"
                @click.stop="toggleProfile"
              >
                <img
                  v-if="auth.user?.avatarUrl"
                  :src="auth.user.avatarUrl"
                  alt=""
                  class="header-avatar"
                />
                <span v-else class="header-avatar ph">{{ profilePh }}</span>
                <span class="user ams-hide-xs">{{ auth.userName }}</span>
              </button>
              <div v-if="profileOpen" class="dropdown-panel profile-panel" role="menu">
                <div class="profile-head">
                  <img
                    v-if="auth.user?.avatarUrl"
                    :src="auth.user.avatarUrl"
                    alt=""
                    class="header-avatar lg"
                  />
                  <div>
                    <div class="profile-name">{{ auth.userName }}</div>
                    <div v-if="auth.user?.email" class="profile-email">{{ auth.user.email }}</div>
                  </div>
                </div>
                <router-link class="menu-link" to="/profile" @click="profileOpen = false">{{
                  t("nav.profile")
                }}</router-link>
                <button type="button" class="menu-link danger" @click="logoutFromMenu">
                  {{ t("app.logout") }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>
      <AdminNav v-if="auth.isLoggedIn" />
    </div>
    <main class="main ams-main-mobile">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from "vue"
import { useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { useAuthStore } from "./stores/auth"
import { useUiStore } from "./stores/ui"
import AdminNav from "./components/AdminNav.vue"
import { setAppLocale, SUPPORTED } from "./i18n"

const { t, locale } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()

const stickyStackRef = ref(null)
const settingsOpen = ref(false)
const profileOpen = ref(false)

const langOptions = [
  { value: "uk", label: "Укр" },
  { value: "en", label: "EN" },
  { value: "de", label: "DE" },
  { value: "ru", label: "RU" },
  { value: "ka", label: "KA" },
]

const profilePh = computed(() => {
  const n = (auth.userName || "?").trim()
  return n.slice(0, 2).toUpperCase()
})

function onLang(v) {
  if (SUPPORTED.includes(v)) {
    setAppLocale(v)
  }
}

function toggleSettings() {
  settingsOpen.value = !settingsOpen.value
  profileOpen.value = false
}

function toggleProfile() {
  profileOpen.value = !profileOpen.value
  settingsOpen.value = false
}

function logoutFromMenu() {
  profileOpen.value = false
  auth.clear()
  router.push({ name: "login" })
}

function closeMenus() {
  settingsOpen.value = false
  profileOpen.value = false
}

function onDocPointerDown(ev) {
  const node = ev.target
  if (node && node.closest && node.closest(".dropdown-wrap")) return
  closeMenus()
}

let ro = null
function syncHeaderHeight() {
  const el = stickyStackRef.value
  const h = el?.offsetHeight ?? 108
  document.documentElement.style.setProperty("--ams-header-h", `${h}px`)
}

onMounted(() => {
  document.addEventListener("pointerdown", onDocPointerDown, true)
  syncHeaderHeight()
  if (stickyStackRef.value && typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(() => syncHeaderHeight())
    ro.observe(stickyStackRef.value)
  }
})

onUnmounted(() => {
  document.removeEventListener("pointerdown", onDocPointerDown, true)
  ro?.disconnect()
})

watch(
  () => auth.isLoggedIn,
  () => {
    closeMenus()
    syncHeaderHeight()
  },
)

watch(
  () => router.currentRoute.value.fullPath,
  () => closeMenus(),
)
</script>

<style scoped>
.app-root {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--ams-bg);
  color: var(--ams-text);
  font-family:
    system-ui,
    -apple-system,
    "Segoe UI",
    Roboto,
    sans-serif;
  transition:
    background-color var(--ams-transition),
    color var(--ams-transition);
}

.ams-sticky-stack {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--ams-panel);
  box-shadow: 0 1px 0 var(--ams-border);
}

.topbar {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--ams-border);
  background: var(--ams-panel);
}

.topbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
}

.topbar h1 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.topbar-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.topbar-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--ams-border);
  background: color-mix(in srgb, var(--ams-bg) 55%, var(--ams-panel));
  color: var(--ams-accent);
  font-size: 0.82rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--ams-accent) 10%, transparent),
    inset 0 1px 0 color-mix(in srgb, #fff 6%, transparent);
  transition:
    border-color var(--ams-transition),
    box-shadow var(--ams-transition),
    background var(--ams-transition),
    color var(--ams-transition);
}

[data-theme="light"] .topbar-pill {
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--ams-accent) 12%, transparent),
    inset 0 1px 0 #fff;
}

.topbar-pill:hover {
  border-color: color-mix(in srgb, var(--ams-accent) 55%, var(--ams-border));
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--ams-accent) 28%, transparent),
    0 0 18px color-mix(in srgb, var(--ams-accent) 22%, transparent);
  background: color-mix(in srgb, var(--ams-accent) 9%, var(--ams-panel));
}

.topbar-pill--icon {
  width: 40px;
  min-width: 40px;
  padding: 0;
  font-size: 1.15rem;
}

.topbar-pill--profile {
  gap: 0.5rem;
  padding-left: 0.45rem;
  padding-right: 0.75rem;
}

.topbar-pill--profile .user {
  color: var(--ams-accent);
  font-weight: 600;
}

.dropdown-wrap {
  position: relative;
}

.dropdown-panel {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 220px;
  padding: 0.75rem;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
  z-index: 120;
}

.settings-panel .ctl {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.65rem;
  font-size: 0.75rem;
  color: var(--ams-muted);
}

.theme-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  text-align: left;
}

.theme-ico {
  font-size: 1.1rem;
}

.gear {
  line-height: 1;
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--ams-accent) 55%, transparent));
}

.header-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--ams-border);
}

.header-avatar.ph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--ams-accent) 22%, var(--ams-panel));
  color: var(--ams-accent);
  font-size: 0.68rem;
  font-weight: 600;
}

.header-avatar.lg {
  width: 44px;
  height: 44px;
}

.profile-panel {
  min-width: 240px;
}

.profile-head {
  display: flex;
  gap: 0.65rem;
  align-items: center;
  margin-bottom: 0.65rem;
  padding-bottom: 0.65rem;
  border-bottom: 1px solid var(--ams-border);
}

.profile-name {
  font-weight: 600;
  font-size: 0.95rem;
}

.profile-email {
  font-size: 0.78rem;
  color: var(--ams-muted);
  word-break: break-all;
}

.menu-link {
  display: block;
  width: 100%;
  padding: 0.5rem 0.35rem;
  border-radius: 6px;
  text-decoration: none;
  color: var(--ams-accent);
  font-size: 0.9rem;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
}

.menu-link:hover {
  background: color-mix(in srgb, var(--ams-accent) 10%, transparent);
}

.menu-link.danger {
  color: #f4212e;
  margin-top: 0.25rem;
}

.menu-link.danger:hover {
  background: rgba(244, 33, 46, 0.12);
}

.user {
  color: var(--ams-muted);
  font-size: 0.9rem;
}

.main {
  flex: 1;
  padding: 1.5rem;
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
}

.btn {
  cursor: pointer;
  border: none;
  border-radius: 8px;
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
}

.btn.ghost {
  background: transparent;
  color: var(--ams-accent);
  border: 1px solid var(--ams-border);
}

.btn.ghost:hover {
  background: color-mix(in srgb, var(--ams-accent) 12%, transparent);
}

.ctl-select {
  padding: 0.35rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
  font-size: 0.85rem;
  width: 100%;
  box-sizing: border-box;
}

@media (max-width: 480px) {
  .topbar h1 {
    font-size: 1.05rem;
  }
}
</style>
