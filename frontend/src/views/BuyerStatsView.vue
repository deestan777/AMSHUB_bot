<template>
  <div class="page">
    <h2 class="title">Статистика баєрів</h2>
    <p class="lead">
      Лічильники лідів, пікселів Facebook, стрімів GA4 та логів. Перехід у фільтровані розділи.
    </p>

    <section v-if="loadError" class="banner error">{{ loadError }}</section>

    <section class="panel">
      <div class="toolbar">
        <button type="button" class="btn primary" :disabled="loading" @click="load">Оновити</button>
        <span v-if="loading" class="muted">Завантаження…</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Баєр</th>
              <th>API-ключ (ліди)</th>
              <th>Ліди</th>
              <th>FB пікселі</th>
              <th>FB логи</th>
              <th>GA стріми</th>
              <th>GA логи</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, idx) in rows" :key="r.userId ?? 'orphan-' + idx">
              <td>
                <template v-if="r.userId != null">
                  <span class="mono">{{ r.email }}</span>
                  <div v-if="r.name" class="muted tiny">{{ r.name }}</div>
                </template>
                <span v-else class="muted">{{ r.name || "—" }}</span>
              </td>
              <td class="mono tiny">
                <template v-if="r.leadsApiKey">
                  <code class="key-snippet">{{ maskKey(r.leadsApiKey) }}</code>
                  <button type="button" class="btn tiny" @click="copyKey(r.leadsApiKey)">Копіювати</button>
                </template>
                <span v-else>—</span>
              </td>
              <td>
                <router-link class="link" :to="leadsQuery(r)">{{ r.leadsCount }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="fbQuery(r)">{{ r.fbPixels }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="fbLogsQuery(r)">{{ r.fbLogs }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="gaQuery(r)">{{ r.googleStreams }}</router-link>
              </td>
              <td>
                <router-link class="link" :to="gaLogsQuery(r)">{{ r.googleMpLogs }}</router-link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!loading && !rows.length" class="muted">Немає даних.</p>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue"
import api from "../api/http"

const rows = ref([])
const loading = ref(true)
const loadError = ref("")

function leadsQuery(r) {
  if (r.userId == null) return { name: "leads", query: { unassigned: "1" } }
  return { name: "leads", query: { ownerId: String(r.userId) } }
}

function fbQuery(r) {
  if (r.userId == null) return { name: "facebook", query: { unassigned: "1" } }
  return { name: "facebook", query: { ownerId: String(r.userId) } }
}

function fbLogsQuery(r) {
  return fbQuery(r)
}

function gaQuery(r) {
  if (r.userId == null) return { name: "google", query: { unassigned: "1" } }
  return { name: "google", query: { ownerId: String(r.userId) } }
}

function gaLogsQuery(r) {
  return gaQuery(r)
}

function maskKey(k) {
  if (!k || k.length < 12) return "••••"
  return `${k.slice(0, 6)}…${k.slice(-4)}`
}

async function copyKey(k) {
  try {
    await navigator.clipboard.writeText(k)
  } catch {
    loadError.value = "Не вдалося скопіювати ключ"
    setTimeout(() => {
      loadError.value = ""
    }, 4000)
  }
}

async function load() {
  loadError.value = ""
  loading.value = true
  try {
    const { data } = await api.get("/stats/buyers")
    rows.value = Array.isArray(data) ? data : []
  } catch (e) {
    loadError.value = e.response?.data?.message || e.message || "Помилка завантаження"
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
}
.lead {
  color: #8b98a5;
  margin: 0;
  font-size: 0.95rem;
}
.panel {
  background: #16181c;
  border: 1px solid #2f3336;
  border-radius: 10px;
  padding: 1rem 1.25rem;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 1rem;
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
  border-bottom: 1px solid #2f3336;
  vertical-align: top;
}
.table th {
  color: #8b98a5;
  font-weight: 500;
}
.mono {
  font-family: ui-monospace, monospace;
}
.tiny {
  font-size: 0.78rem;
}
.key-snippet {
  display: inline-block;
  margin-right: 0.35rem;
  color: #c4cfda;
}
.muted {
  color: #8b98a5;
}
.link {
  color: #1d9bf0;
  text-decoration: none;
}
.link:hover {
  text-decoration: underline;
}
.banner.error {
  background: rgba(244, 33, 46, 0.12);
  border: 1px solid rgba(244, 33, 46, 0.35);
  color: #f4212e;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  font-size: 0.9rem;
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
  background: #1d9bf0;
  color: #fff;
}
.btn.tiny {
  padding: 0.2rem 0.45rem;
  font-size: 0.72rem;
  background: #2f3336;
  color: #e7e9ea;
}
</style>
