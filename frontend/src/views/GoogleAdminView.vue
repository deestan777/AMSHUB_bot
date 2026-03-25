<template>
  <div class="page">
    <h2 class="title">{{ t("google.title") }}</h2>
    <p class="lead">{{ t("google.lead") }}</p>

    <section v-if="adminFilterActive" class="panel filter-bar ams-sticky-below-header">
      <p class="filter-text">
        {{ t("google.filterBar", { label: adminFilterLabel }) }}
        <router-link :to="{ name: 'google' }" class="link-reset">{{ t("google.showAll") }}</router-link>
      </p>
    </section>

    <section v-if="banner" class="banner" :class="bannerType">{{ banner }}</section>

    <section class="panel">
      <h3>{{ t("google.addSection") }}</h3>
      <form class="form-row" @submit.prevent="addStream">
        <label>
          <span>{{ t("google.measurementId") }}</span>
          <input v-model="newStream.measurement_id" type="text" required placeholder="G-XXXXXXXX" />
        </label>
        <label>
          <span>{{ t("google.apiSecret") }}</span>
          <input
            v-model="newStream.api_secret"
            type="password"
            required
            :placeholder="t('google.secretPlaceholder')"
            autocomplete="off"
          />
        </label>
        <label>
          <span>{{ t("google.labelOptional") }}</span>
          <input
            v-model="newStream.label"
            type="text"
            :placeholder="t('google.labelPlaceholder')"
          />
        </label>
        <button type="submit" class="btn primary" :disabled="saving">{{ t("google.add") }}</button>
      </form>
    </section>

    <section class="panel">
      <h3>{{ t("google.streamsList") }}</h3>
      <div v-if="loading.streams" class="muted">{{ t("common.loading") }}</div>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t("users.colId") }}</th>
              <th>{{ t("google.measurementId") }}</th>
              <th>{{ t("google.labelCol") }}</th>
              <th>{{ t("google.apiSecret") }}</th>
              <th>{{ t("google.created") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in streams" :key="s.id">
              <td>{{ s.id }}</td>
              <td class="mono">{{ s.measurement_id }}</td>
              <td>{{ s.label || dash }}</td>
              <td class="mono">{{ mask(s.api_secret) }}</td>
              <td>{{ formatDate(s.created_at) }}</td>
              <td class="actions">
                <button type="button" class="btn tiny" @click="openEdit(s)">{{ t("common.edit") }}</button>
                <button type="button" class="btn tiny danger" @click="removeStream(s)">
                  {{ t("users.delete") }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!loading.streams && !streams.length" class="muted">{{ t("google.noStreams") }}</p>
    </section>

    <section class="panel">
      <h3>{{ t("google.logsSection") }}</h3>
      <div class="filters ams-sticky-in-panel-mid">
        <label>
          <span>{{ t("google.filterMeasurement") }}</span>
          <select v-model="logFilter.measurement_id">
            <option value="">{{ t("common.all") }}</option>
            <option v-for="s in streams" :key="'m-' + s.id" :value="s.measurement_id">
              {{ s.measurement_id }}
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
              <th>{{ t("google.ok") }}</th>
              <th>{{ t("google.http") }}</th>
              <th>{{ t("google.measurementId") }}</th>
              <th>{{ t("google.event") }}</th>
              <th>{{ t("google.clientId") }}</th>
              <th>{{ t("common.time") }}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="l in logs" :key="l.id">
              <tr>
                <td>{{ l.id }}</td>
                <td>{{ l.ok ? t("common.yes") : t("common.no") }}</td>
                <td>{{ l.response_status }}</td>
                <td class="mono">{{ l.measurement_id }}</td>
                <td>{{ l.event_name }}</td>
                <td class="mono">{{ l.client_id || dash }}</td>
                <td>{{ formatDate(l.created_at) }}</td>
                <td>
                  <button type="button" class="btn tiny" @click="toggleLog(l.id)">
                    {{ expandedLog === l.id ? t("common.hide") : t("common.detail") }}
                  </button>
                </td>
              </tr>
              <tr v-if="expandedLog === l.id" class="extra-row">
                <td colspan="8">
                  <p class="sub">{{ t("google.responseBody") }}</p>
                  <pre class="json">{{ l.response_body || dash }}</pre>
                  <p class="sub">{{ t("google.payloadToGa") }}</p>
                  <pre class="json">{{ pretty(l.request_body) }}</pre>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p v-if="!loading.logs && !logs.length" class="muted">{{ t("google.noLogs") }}</p>
    </section>

    <div v-if="editStream" class="modal-backdrop" @click.self="editStream = null">
      <div class="modal">
        <h4>{{ t("google.editTitle", { id: editStream.id }) }}</h4>
        <form @submit.prevent="saveEdit">
          <label>
            <span>{{ t("google.measurementId") }}</span>
            <input v-model="editStream.measurement_id" type="text" required />
          </label>
          <label>
            <span>{{ t("google.apiSecret") }}</span>
            <input v-model="editStream.api_secret" type="text" required autocomplete="off" />
          </label>
          <label>
            <span>{{ t("google.label") }}</span>
            <input v-model="editStream.label" type="text" />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn ghost" @click="editStream = null">{{ t("common.cancel") }}</button>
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
  if (route.query.unassigned === "1") return t("google.filterUnassigned")
  if (route.query.ownerId) return t("google.filterBuyer", { id: route.query.ownerId })
  return ""
})

function ownerQueryParams() {
  if (!auth.isAdmin) return {}
  if (route.query.unassigned === "1") return { unassigned: "1" }
  if (route.query.ownerId) return { ownerId: String(route.query.ownerId) }
  return {}
}

const streams = ref([])
const logs = ref([])
const loading = reactive({ streams: true, logs: true })
const saving = ref(false)
const banner = ref("")
const bannerType = ref("ok")
const newStream = reactive({ measurement_id: "", api_secret: "", label: "" })
const logFilter = reactive({ measurement_id: "", limit: 50 })
const expandedLog = ref(null)
const editStream = ref(null)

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
  if (s.length <= 8) return "••••"
  return `${s.slice(0, 3)}…${s.slice(-3)}`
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

async function loadStreams() {
  loading.streams = true
  try {
    const { data } = await api.get("/api/google/streams", { params: ownerQueryParams() })
    streams.value = Array.isArray(data) ? data : []
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("google.errStreams"), "error")
  } finally {
    loading.streams = false
  }
}

async function loadLogs() {
  loading.logs = true
  expandedLog.value = null
  try {
    const params = { limit: logFilter.limit || 50, ...ownerQueryParams() }
    if (logFilter.measurement_id) params.measurement_id = logFilter.measurement_id
    const { data } = await api.get("/api/google/logs", { params })
    logs.value = Array.isArray(data) ? data : []
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("google.errLogs"), "error")
  } finally {
    loading.logs = false
  }
}

async function addStream() {
  saving.value = true
  try {
    const body = {
      measurement_id: newStream.measurement_id.trim(),
      api_secret: newStream.api_secret.trim(),
    }
    const lbl = newStream.label.trim()
    if (lbl) body.label = lbl
    await api.post("/api/google/streams", body)
    newStream.measurement_id = ""
    newStream.api_secret = ""
    newStream.label = ""
    showBanner(t("google.streamAdded"))
    await loadStreams()
    await loadLogs()
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("google.errAdd"), "error")
  } finally {
    saving.value = false
  }
}

async function openEdit(s) {
  try {
    const { data } = await api.get(`/api/google/streams/${s.id}`)
    editStream.value = {
      id: data.id,
      measurement_id: data.measurement_id,
      api_secret: data.api_secret,
      label: data.label || "",
    }
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("google.errLoadEdit"), "error")
  }
}

async function saveEdit() {
  if (!editStream.value) return
  saving.value = true
  try {
    await api.put(`/api/google/streams/${editStream.value.id}`, {
      measurement_id: editStream.value.measurement_id.trim(),
      api_secret: editStream.value.api_secret.trim(),
      label: editStream.value.label?.trim() ?? "",
    })
    editStream.value = null
    showBanner(t("google.saved"))
    await loadStreams()
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("google.errSave"), "error")
  } finally {
    saving.value = false
  }
}

async function removeStream(s) {
  if (!confirm(t("google.confirmDelete", { id: s.measurement_id }))) return
  try {
    await api.delete(`/api/google/streams/${s.id}`)
    showBanner(t("google.deleted"))
    await loadStreams()
    await loadLogs()
  } catch (e) {
    showBanner(e.response?.data?.message || e.message || t("google.errDelete"), "error")
  }
}

watch(
  () => [route.query.ownerId, route.query.unassigned],
  () => {
    loadStreams()
    loadLogs()
  },
)

let logReloadTimer = null
watch(
  () => ({ measurement_id: logFilter.measurement_id, limit: logFilter.limit }),
  () => {
    clearTimeout(logReloadTimer)
    logReloadTimer = setTimeout(() => loadLogs(), 320)
  },
)

onMounted(async () => {
  await loadStreams()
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
  min-width: 200px;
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
  min-width: 140px;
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
  font-size: 0.78rem;
}
.mono {
  font-family: ui-monospace, monospace;
  font-size: 0.75rem;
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
  max-height: 220px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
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
  max-width: 440px;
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
