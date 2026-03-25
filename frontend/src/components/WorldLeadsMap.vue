<template>
  <section class="map-card ams-fade-in">
    <h3 class="map-title">{{ t("dashboard.worldMap") }}</h3>
    <p class="map-lead">{{ t("dashboard.worldMapLead") }}</p>

    <p v-if="err" class="err">{{ err }}</p>
    <p v-else-if="pending" class="muted">{{ t("common.loading") }}</p>

    <div
      v-else
      class="map-wrap"
      @mouseleave="onLeave"
    >
      <svg
        class="map-svg"
        viewBox="0 0 360 170"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="amsOcean" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" :stop-color="oceanHi" />
            <stop offset="100%" :stop-color="oceanLo" />
          </linearGradient>
        </defs>
        <rect width="360" height="170" fill="url(#amsOcean)" rx="8" />
        <image
          class="world-layer"
          :href="worldMapUrl"
          x="0"
          y="0"
          width="360"
          height="170"
          preserveAspectRatio="xMidYMid meet"
        />
        <rect
          width="360"
          height="170"
          :fill="oceanTint"
          rx="8"
          opacity="0.22"
        />
        <g stroke="currentColor" class="grid" fill="none" opacity="0.14">
          <path v-for="lng in gridLng" :key="'lg' + lng" :d="`M ${lng} 0 V 170`" />
          <path v-for="la in gridLat" :key="'lt' + la" :d="`M 0 ${la} H 360`" />
        </g>
        <text x="180" y="22" text-anchor="middle" class="map-caption">{{ t("dashboard.worldMapHint") }}</text>

        <g
          v-for="dot in dots"
          :key="dot.iso2"
          class="hs-root"
          :transform="`translate(${dot.cx} ${dot.cy})`"
          @mouseenter="(ev) => onEnter(dot.iso2, ev)"
          @mousemove="onMove"
        >
          <g class="hs-scale">
            <circle
              :r="dot.r"
              class="hs-glow"
              :style="{ opacity: dot.glowOpacity }"
            />
            <circle :r="dot.rInner" class="hs-core" />
          </g>
        </g>
      </svg>

      <transition name="map-popup-t">
        <div
          v-if="popup && popupPos"
          class="popup"
          :style="{ left: popupPos.x + 'px', top: popupPos.y + 'px' }"
        >
          <div class="popup-head">
            <span class="popup-flag" aria-hidden="true">{{ flagEmoji(popup.iso2) }}</span>
            <span class="popup-title">{{ countryName(popup.iso2) }}</span>
          </div>
          <p v-if="popup.loading" class="popup-muted">{{ t("common.loading") }}</p>
          <template v-else>
            <p class="popup-count">
              <strong>{{ popup.count }}</strong> {{ t("dashboard.mapLeads") }}
            </p>
            <ul class="popup-traffic">
              <li>{{ t("dashboard.mapTrafficFbOnly") }} — {{ popup.traffic?.facebookOnly ?? 0 }}</li>
              <li>{{ t("dashboard.mapTrafficGoogleOnly") }} — {{ popup.traffic?.googleOnly ?? 0 }}</li>
              <li>{{ t("dashboard.mapTrafficBoth") }} — {{ popup.traffic?.both ?? 0 }}</li>
              <li>{{ t("dashboard.mapOther") }} — {{ popup.traffic?.other ?? 0 }}</li>
            </ul>
            <p v-if="popup.recent?.length" class="popup-recent-h">{{ t("dashboard.mapRecent") }}</p>
            <ul class="popup-recent">
              <li v-for="r in popup.recent" :key="r.id">
                <span class="mono">#{{ r.id }}</span>
                {{ r.domain || "—" }} · {{ r.traffic }}
              </li>
            </ul>
          </template>
        </div>
      </transition>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from "vue"
import { useQuery } from "@tanstack/vue-query"
import { useI18n } from "vue-i18n"
import { useUiStore } from "../stores/ui"
import api from "../api/http"

const { t, locale } = useI18n()
const ui = useUiStore()

const worldMapUrl = `${import.meta.env.BASE_URL}world-map.svg`

const oceanHi = computed(() => (ui.theme === "light" ? "#dbe7f2" : "#1a2a38"))
const oceanLo = computed(() => (ui.theme === "light" ? "#b8cfe4" : "#0f1f2d"))
const oceanTint = computed(() => (ui.theme === "light" ? "#6b90b8" : "#0a1520"))

const ISO_CENTROID = {
  UA: [49, 32],
  US: [38, -97],
  CA: [56, -96],
  MX: [23, -102],
  BR: [-10, -53],
  AR: [-34, -64],
  GB: [54, -2],
  IE: [53, -8],
  FR: [46, 2],
  DE: [51.2, 10.4],
  PL: [52, 19],
  ES: [40, -3.5],
  IT: [42.8, 12.6],
  PT: [39.6, -8],
  NL: [52.2, 5.3],
  BE: [50.5, 4.7],
  CH: [46.9, 7.9],
  AT: [47.5, 14.5],
  CZ: [49.8, 15.5],
  SK: [48.7, 19.7],
  HU: [47.2, 19.5],
  RO: [45.9, 25],
  BG: [42.7, 25.5],
  GR: [39, 22],
  TR: [39, 35],
  IL: [31, 34.8],
  AE: [24, 54],
  SA: [24, 45],
  ZA: [-29, 24],
  NG: [9.1, 8.7],
  EG: [26.8, 30],
  IN: [22, 79],
  CN: [35, 104],
  JP: [36, 138],
  KR: [36, 128],
  TH: [14, 101],
  VN: [16, 106],
  ID: [-2, 118],
  MY: [4.2, 102],
  PH: [13, 122],
  AU: [-25, 134],
  NZ: [-41, 174],
  KZ: [48, 68],
  UZ: [41.5, 64],
  GE: [42.3, 43.8],
  AZ: [40.5, 47.5],
  MD: [47, 28.8],
  BY: [53.7, 27.9],
  LT: [55.2, 23.9],
  LV: [56.9, 24.6],
  EE: [58.6, 25],
  FI: [64, 26],
  SE: [62, 15],
  NO: [64, 11],
  DK: [56.2, 9.5],
  IS: [64.9, -18.5],
  RU: [60, 100],
  AM: [40.3, 45],
}

function project(lat, lng) {
  const cx = lng + 180
  const cy = ((90 - lat) / 180) * 170
  return { cx, cy }
}

const gridLng = [45, 90, 135, 180, 225, 270, 315]
const gridLat = [28, 57, 85, 113, 142]

const statsQ = useQuery({
  queryKey: ["leads", "geo-stats"],
  queryFn: async () => (await api.get("/leads/geo-stats")).data,
})

const items = computed(() => {
  const raw = statsQ.data.value?.items
  return Array.isArray(raw) ? raw : []
})

const pending = computed(() => statsQ.isPending.value)
const err = computed(() => {
  const e = statsQ.error.value
  return e ? e.response?.data?.message || e.message || String(e) : ""
})

const maxCount = computed(() => {
  let m = 0
  for (const it of items.value) {
    if (it.count > m) m = it.count
  }
  return m || 1
})

/** М’які «лямки»: малий радіус, низька непрозорість; насиченість за часткою від макс. */
const dots = computed(() => {
  const out = []
  for (const { iso2, count } of items.value) {
    const c = ISO_CENTROID[iso2]
    if (!c || !count) continue
    const { cx, cy } = project(c[0], c[1])
    const t = count / maxCount.value
    const r = 3.5 + t * 7.5
    const rInner = Math.max(1.5, r * 0.42)
    const glowOpacity = 0.08 + t * 0.14
    out.push({ iso2, cx, cy, r, rInner, glowOpacity, count })
  }
  return out
})

function countryName(iso2) {
  if (!iso2) return ""
  try {
    const loc = locale.value === "uk" ? "uk" : locale.value === "ru" ? "ru" : "en"
    return new Intl.DisplayNames([loc], { type: "region" }).of(iso2) || iso2
  } catch {
    return iso2
  }
}

function flagEmoji(iso2) {
  if (!iso2 || iso2.length !== 2) return ""
  const u = iso2.toUpperCase()
  if (!/^[A-Z]{2}$/.test(u)) return ""
  const A = 0x1f1e6
  return String.fromCodePoint(A + u.charCodeAt(0) - 65, A + u.charCodeAt(1) - 65)
}

const popup = ref(null)
const popupPos = ref(null)

function onMove(ev) {
  if (!popup.value) return
  const wrap = ev.currentTarget?.closest?.(".map-wrap")
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  let x = ev.clientX - rect.left + 14
  let y = ev.clientY - rect.top + 14
  const pw = 260
  const ph = 220
  if (x + pw > rect.width) x = ev.clientX - rect.left - pw - 14
  if (y + ph > rect.height) y = ev.clientY - rect.top - ph - 14
  popupPos.value = { x, y }
}

function onEnter(iso2, ev) {
  popup.value = { iso2, loading: true, count: 0, traffic: {}, recent: [] }
  if (ev) onMove(ev)
  api
    .get("/leads/geo-stats/detail", { params: { country: iso2 } })
    .then(({ data }) => {
      if (!popup.value || popup.value.iso2 !== iso2) return
      popup.value = {
        iso2,
        loading: false,
        count: data.count,
        traffic: data.traffic,
        recent: data.recent || [],
      }
    })
    .catch(() => {
      if (popup.value?.iso2 === iso2) {
        popup.value = {
          iso2,
          loading: false,
          count: 0,
          traffic: { facebookOnly: 0, googleOnly: 0, both: 0, other: 0 },
          recent: [],
        }
      }
    })
}

function onLeave() {
  popup.value = null
  popupPos.value = null
}
</script>

<style scoped>
.map-card {
  margin-top: 1.5rem;
  padding: 1rem 1.15rem;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  border-radius: 12px;
}
.map-title {
  margin: 0 0 0.35rem;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--ams-text);
}
.map-lead {
  margin: 0 0 0.75rem;
  font-size: 0.88rem;
  color: var(--ams-muted);
}
.err {
  color: #f4212e;
  font-size: 0.88rem;
}
.map-wrap {
  position: relative;
  color: var(--ams-muted);
}
.map-svg {
  width: 100%;
  max-width: 720px;
  display: block;
  border-radius: 8px;
}
.map-svg :deep(image.world-layer) {
  opacity: 0.72;
}
[data-theme="light"] .map-svg :deep(image.world-layer) {
  opacity: 0.88;
}
.map-caption {
  fill: var(--ams-muted);
  font-size: 10px;
  pointer-events: none;
}

/* Гаряча точка: ледь видимий диск, при hover плавне збільшення */
.map-svg :deep(.hs-root) {
  cursor: pointer;
}
.map-svg :deep(.hs-scale) {
  transform-origin: 0 0;
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.map-svg :deep(.hs-root:hover .hs-scale) {
  transform: scale(1.38);
}
.map-svg :deep(.hs-glow) {
  fill: var(--ams-accent);
  stroke: var(--ams-accent);
  stroke-width: 0.35;
  transition: opacity 0.28s ease;
}
.map-svg :deep(.hs-root:hover .hs-glow) {
  opacity: 0.55 !important;
}
.map-svg :deep(.hs-core) {
  fill: color-mix(in srgb, var(--ams-accent) 75%, #fff);
  opacity: 0.35;
  pointer-events: none;
  transition: opacity 0.28s ease;
}
.map-svg :deep(.hs-root:hover .hs-core) {
  opacity: 0.65;
}

.map-popup-t-enter-active,
.map-popup-t-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s cubic-bezier(0.4, 0, 0.2, 1);
}
.map-popup-t-enter-from,
.map-popup-t-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.96);
}
.map-popup-t-enter-to,
.map-popup-t-leave-from {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.popup {
  position: absolute;
  z-index: 10;
  min-width: 220px;
  max-width: 280px;
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  background: var(--ams-panel);
  border: 1px solid var(--ams-border);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.2);
  pointer-events: none;
  will-change: transform, opacity;
}
.popup-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
}
.popup-flag {
  font-size: 1.35rem;
  line-height: 1;
}
.popup-title {
  font-weight: 600;
  font-size: 0.95rem;
  color: var(--ams-text);
}
.popup-muted {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ams-muted);
}
.popup-count {
  margin: 0.25rem 0;
  font-size: 0.88rem;
  color: var(--ams-text);
}
.popup-traffic {
  margin: 0.35rem 0 0;
  padding-left: 1.1rem;
  font-size: 0.8rem;
  color: var(--ams-muted);
}
.popup-recent-h {
  margin: 0.5rem 0 0.25rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ams-text);
}
.popup-recent {
  margin: 0;
  padding-left: 1rem;
  font-size: 0.75rem;
  color: var(--ams-muted);
}
.mono {
  font-family: ui-monospace, monospace;
}
.muted {
  color: var(--ams-muted);
}
</style>
