<template>
  <div class="page">
    <h2 class="title">{{ t("facebook.title") }}</h2>
    <p class="lead">{{ t("facebook.lead") }}</p>

    <section v-if="adminFilterActive" class="panel filter-bar ams-sticky-below-header">
      <p class="filter-text">
        {{ t("facebook.filterBar", { label: adminFilterLabel }) }}
        <router-link :to="{ name: 'facebook' }" class="link-reset">{{ t("facebook.showAll") }}</router-link>
      </p>
    </section>

    <section v-if="banner" class="banner" :class="bannerType">{{ banner }}</section>

    <section class="panel">
      <h3>{{ t("facebook.addSection") }}</h3>
      <form class="form-row" @submit.prevent="addPixel">
        <label>
          <span>{{ t("facebook.pixelId") }}</span>
          <input v-model="newPixel.pixel_id" type="text" required placeholder="1234567890" />
        </label>
        <label>
          <span>{{ t("facebook.accessToken") }}</span>
          <input
            v-model="newPixel.access_token"
            type="password"
            required
            placeholder="EAAB…"
            autocomplete="off"
          />
        </label>
        <button type="submit" class="btn primary" :disabled="saving">{{ t("facebook.add") }}</button>
      </form>
    </section>

    <section class="panel">
      <h3>{{ t("facebook.pixelsList") }}</h3>
      <div v-if="loading.pixels" class="muted">{{ t("common.loading") }}</div>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t("users.colId") }}</th>
              <th>{{ t("facebook.pixelId") }}</th>
              <th>{{ t("facebook.tokenCol") }}</th>
              <th>{{ t("facebook.created") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in pixels" :key="p.id">
              <td>{{ p.id }}</td>
              <td class="mono">{{ p.pixel_id }}</td>
              <td class="mono">{{ mask(p.access_token) }}</td>
              <td>{{ formatDate(p.created_at) }}</td>
              <td class="actions">
                <button type="button" class="btn tiny" @click="openEdit(p)">{{ t("common.edit") }}</button>
                <button type="button" class="btn tiny danger" @click="removePixel(p)">
                  {{ t("users.delete") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!loading.pixels && !pixels.length" class="muted">{{ t("facebook.noPixels") }}</p>
    </section>

    <section class="panel">
      <h3>{{ t("facebook.logsSection") }}</h3>
      <div class="filters ams-sticky-in-panel-mid">
        <label>
          <span>{{ t("facebook.filterPixel") }}</span>
          <select v-model="logFilter.pixel_id">
            <option value="">{{ t("common.all") }}</option>
            <option v-for="p in pixels" :key="'f-' + p.id" :value="p.pixel_id">
              {{ p.pixel_id }}
            </option>
          </select>
        </label>
        <label>
          <span>{{ t("common.limit") }}</span>
          <input v-model.number="logFilter.limit" type="number" min="10" max="500" />
        </label>
        <button type="button" class="btn primary" :disabled="loading.logs" @click="loadLogs">
          {{ t("common.refresh") }}
        </button>
      </div>
      <div v-if="loading.logs" class="muted">{{ t("common.loading") }}</div>
      <div v-else class="table-wrap">
        <table class="table compact">
          <thead>
            <tr>
              <th>{{ t("users.colId") }}</th>
              <th>{{ t("facebook.clickId") }}</th>
              <th>{{ t("facebook.event") }}</th>
              <th>{{ t("facebook.pixel") }}</th>
              <th>{{ t("common.time") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="l in logs" :key="l.id">
              <tr>
                <td>{{ l.id }}</td>
                <td class="mono">{{ l.click_id || dash }}</td>
                <td>{{ l.event_name }}</td>
                <td class="mono">{{ l.pixel_id }}</td>
                <td>{{ formatDate(l.created_at) }}</td>
                <td>
                  <button type="button" class="btn tiny" @click="toggleLog(l.id)">
                    {{ expandedLog === l.id ? t("common.hide") : t("common.detail") }}
                  </button>
                </td>
              </tr>
              <tr v-if="expandedLog === l.id" class="extra-row">
                <td colspan="6">
                  <p class="sub">{{ t("facebook.fbResponse") }}</p>
                  <pre class="json">{{ pretty(l.fb_response_body) }}</pre>
                  <p class="sub">{{ t("facebook.requestSaved") }}</p>
                  <pre class="json">{{ pretty(l.request_body) }}</pre>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p v-if="!loading.logs && !logs.length" class="muted">{{ t("facebook.noLogs") }}</p>
    </section>

    <div v-if="editPixel" class="modal-backdrop" @click.self="editPixel = null">
      <div class="modal">
        <h4>{{ t("facebook.editTitle", { id: editPixel.id }) }}</h4>
        <form @submit.prevent="saveEdit">
          <label>
            <span>{{ t("facebook.pixelId") }}</span>
            <input v-model="editPixel.pixel_id" type="text" required />
          </label>
          <label>
            <span>{{ t("facebook.accessToken") }}</span>
            <input v-model="editPixel.access_token" type="text" required autocomplete="off" />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn ghost" @click="editPixel = null">{{ t("common.cancel") }}</button>
            <button type="submit" class="btn primary" :disabled="saving">{{ t("common.save") }}</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted, computed, watch } from "vue"
import { useRoute } from "vue-router"
import { useI18n } from "vue-i18n"
import { useAuthStore } from "../stores/auth"
import api from "../api/http"

const { t, locale } = useI18n()
const route = useRoute()
const auth = useAuthStore()

const dash = computed(() => t("chat.emptyName"))

const adminFilterActive = computed(() => {
  if (!auth.isAdmin) return false
  return route.query.unassigned === "1" || !!route.query.ownerId
})

const adminFilterLabel = computed(() => {
  if (route.query.unassigned === "1") return t("facebook.filterUnassigned")
  if (route.query.ownerId) return t("facebook.filterBuyer", { id: route.query.ownerId })
  return ""
})

function ownerQueryParams() {
  if (!auth.isAdmin) return {}
  if (route.query.unassigned === "1") return { unassigned: "1" }
  if (route.query.ownerId) return { ownerId: String(route.query.ownerId) }
  return {}
}

const pixels = ref([])
const logs = ref([])
const loading = reactive({ pixels: true, logs: true })
const saving = ref(false)
const banner = ref("")
const bannerType = ref("ok")
const newPixel = reactive({ pixel_id: "", access_token: "" })
const logFilter = reactive({ pixel_id: "", limit: 50 })
const expandedLog = ref(null)
const editPixel = ref(null)

function formatDate(v) {
  if (!v) return t("chat.emptyName")
  const map = { uk: "uk-UA", en: "en-US", de: "de-DE", ru: "ru-RU", ka: "ka-GE" }
  const tag = map[locale.value] || "en-US"
  try {
    return new Date(v).toLocaleString(tag)
  } catch {
    return String(v)
  }
}

function mask(s) {
  if (!s || typeof s !== "string") return t("chat.emptyName")
  if (s.length <= 10) return "••••"
  return `${s.slice(0, 4)}…${s.slice(-4)}`
}

function pretty(v) {
  if (v == null) return t("chat.emptyName")
  try {
    return JSON.stringify(v, null, 2)
  } catch {
    return String(v)
  }
}

function showBanner(msg, type = "ok") {
  banner.value = msg
  bannerType.value = type
  setTimeout(() => {
    banner.value = ""
  }, 5000)
}

function toggleLog(id) {
  expandedLog.value = expandedLog.value === id ? null : id
}

async function loadPixels() {
  loading.pixels = true
  try {
    const { data } = await api.get("/api/fb/pixels", { params: ownerQueryParams() })
    pixels.value = Array.isArray(data) ? data : []
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || "Помилка пікселів", "error")
  } finally {
    loading.pixels = false
  }
}

async function loadLogs() {
  loading.logs = true
  expandedLog.value = null
  try {
    const params = { limit: logFilter.limit || 50, ...ownerQueryParams() }
    if (logFilter.pixel_id) params.pixel_id = logFilter.pixel_id
    const { data } = await api.get("/api/fb/logs", { params })
    logs.value = Array.isArray(data) ? data : []
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("facebook.errLogs"), "error")
  } finally {
    loading.logs = false
  }
}

async function addPixel() {
  saving.value = true
  try {
    await api.post("/api/fb/pixels", {
      pixel_id: newPixel.pixel_id.trim(),
      access_token: newPixel.access_token.trim(),
    })
    newPixel.pixel_id = ""
    newPixel.access_token = ""
    showBanner(t("facebook.pixelAdded"))
    await loadPixels()
    await loadLogs()
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("facebook.errAdd"), "error")
  } finally {
    saving.value = false
  }
}

async function openEdit(p) {
  try {
    const { data } = await api.get(`/api/fb/pixels/${p.id}`)
    editPixel.value = {
      id: data.id,
      pixel_id: data.pixel_id,
      access_token: data.access_token,
    }
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("facebook.errLoadEdit"), "error")
  }
}

async function saveEdit() {
  if (!editPixel.value) return
  saving.value = true
  try {
    await api.put(`/api/fb/pixels/${editPixel.value.id}`, {
      pixel_id: editPixel.value.pixel_id.trim(),
      access_token: editPixel.value.access_token.trim(),
    })
    editPixel.value = null
    showBanner(t("facebook.saved"))
    await loadPixels()
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("facebook.errSave"), "error")
  } finally {
    saving.value = false
  }
}

async function removePixel(p) {
  if (!confirm(t("facebook.confirmDelete", { id: p.pixel_id }))) return
  try {
    await api.delete(`/api/fb/pixels/${p.id}`)
    showBanner(t("facebook.deleted"))
    await loadPixels()
    await loadLogs()
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("facebook.errDelete"), "error")
  }
}

watch(
  () => [route.query.ownerId, route.query.unassigned],
  () => {
    loadPixels()
    loadLogs()
  },
)

let logReloadTimer = null
watch(
  () => ({ pixel_id: logFilter.pixel_id, limit: logFilter.limit }),
  () => {
    clearTimeout(logReloadTimer)
    logReloadTimer = setTimeout(() => loadLogs(), 320)
  },
)

onMounted(async () => {
  await loadPixels()
  await loadLogs()
})

onUnmounted(() => clearTimeout(logReloadTimer))
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  color: var(--ams-text);
}
.title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
  color: var(--ams-text);
}
.lead {
  color: var(--ams-muted);
  margin: 0;
  font-size: 0.95rem;
}
.filter-bar {
  padding: 0.75rem 1rem;
}
.filter-text {
  margin: 0;
  font-size: 0.9rem;
  color: var(--ams-text);
}
.link-reset {
  color: var(--ams-accent);
  margin-left: 0.35rem;
}
.panel {
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: var(--ams-radius);
  padding: 1rem 1.25rem;
}
.panel h3 {
  margin: 0 0 1rem;
  font-size: 1.05rem;
  color: var(--ams-text);
}
.form-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;
}
.form-row label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.form-row input {
  min-width: 220px;
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;
  margin-bottom: 1rem;
}
.filters label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.filters input,
.filters select {
  padding: 0.45rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
  min-width: 120px;
}
.table-wrap {
  overflow-x: auto;
}
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}
.table th,
.table td {
  text-align: left;
  padding: 0.5rem 0.6rem;
  border-bottom: 1px solid var(--ams-border);
  color: var(--ams-text);
  vertical-align: top;
}
.table th {
  color: var(--ams-muted);
  font-weight: 500;
}
.table.compact td {
  font-size: 0.8rem;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 0.78rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.extra-row td {
  background: color-mix(in srgb, var(--ams-bg) 88%, var(--ams-panel));
}
.sub {
  margin: 0.5rem 0 0.25rem;
  font-size: 0.8rem;
  color: var(--ams-muted);
}
.json {
  margin: 0 0 0.75rem;
  padding: 0.65rem;
  font-size: 0.75rem;
  overflow-x: auto;
  color: var(--ams-text);
  background: var(--ams-bg);
  border: 1px solid var(--ams-border);
  border-radius: 8px;
  max-height: 280px;
  overflow-y: auto;
}
.muted {
  color: var(--ams-muted);
  font-size: 0.9rem;
}
.banner {
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
}
.banner.ok {
  background: color-mix(in srgb, #00ba7c 14%, var(--ams-panel));
  border: 1px solid color-mix(in srgb, #00ba7c 35%, var(--ams-border));
  color: #00ba7c;
}
.banner.error {
  background: color-mix(in srgb, #f4212e 12%, var(--ams-panel));
  border: 1px solid color-mix(in srgb, #f4212e 35%, var(--ams-border));
  color: #f4212e;
}
.btn {
  cursor: pointer;
  border: none;
  border-radius: 8px;
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
}
.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.btn.primary {
  background: var(--ams-accent);
  color: #fff;
}
.btn.ghost {
  background: transparent;
  color: var(--ams-accent);
  border: 1px solid var(--ams-border);
}
.btn.tiny {
  padding: 0.25rem 0.5rem;
  font-size: 0.78rem;
  background: color-mix(in srgb, var(--ams-text) 10%, var(--ams-panel));
  color: var(--ams-text);
  border: 1px solid var(--ams-border);
}
.btn.tiny.danger {
  background: color-mix(in srgb, #f4212e 14%, var(--ams-panel));
  color: #f4212e;
  border: 1px solid color-mix(in srgb, #f4212e 30%, var(--ams-border));
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 1rem;
}
.modal {
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
  padding: 1.25rem;
  width: 100%;
  max-width: 420px;
  color: var(--ams-text);
}
.modal h4 {
  margin: 0 0 1rem;
  color: var(--ams-text);
}
.modal label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.85rem;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.modal input {
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  border: 1px solid var(--ams-border);
  background: var(--ams-bg);
  color: var(--ams-text);
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
</style>
