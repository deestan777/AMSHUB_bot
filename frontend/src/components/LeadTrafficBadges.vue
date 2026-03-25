<script setup>
import { computed } from "vue"

const props = defineProps({
  utmIconKey: { type: String, default: null },
  utmIconTitle: { type: String, default: "" },
  browserIconKey: { type: String, default: null },
  browserIconTitle: { type: String, default: "" },
})

const show = computed(() => !!(props.utmIconKey || props.browserIconKey))

function utmSvg(key) {
  return props.utmIconKey === key
}

function brSvg(key) {
  return props.browserIconKey === key
}
</script>

<template>
  <div v-if="show" class="traffic-badges">
    <span
      v-if="utmIconKey"
      class="tb"
      :title="utmIconTitle || undefined"
      role="img"
      :aria-label="utmIconTitle || 'Traffic source'"
    >
      <!-- utm: bing -->
      <svg
        v-if="utmSvg('bing')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="5" fill="#008373" />
        <path
          fill="#fff"
          d="M7.5 4.5h4.8c2.8 0 4.5 1.6 4.5 3.9 0 1.6-.8 2.8-2.2 3.4L17 19.5h-3.2l-2.1-6.8h-1.2V19.5H7.5V4.5zm4.5 3.2h-1.3v4.1h1.2c1.2 0 1.9-.6 1.9-2 0-1.3-.7-2.1-1.8-2.1z"
        />
      </svg>
      <!-- google -->
      <svg
        v-else-if="utmSvg('google')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      <!-- facebook -->
      <svg
        v-else-if="utmSvg('facebook')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="5" fill="#1877F2" />
        <path
          fill="#fff"
          d="M14 12h2.5l.5-3H14V7.5c0-.9.3-1.5 1.6-1.5H17V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V9H8v3h2.3v7h3v-7z"
        />
      </svg>
      <!-- instagram -->
      <svg
        v-else-if="utmSvg('instagram')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ig" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" style="stop-color: #f09433" />
            <stop offset="50%" style="stop-color: #e6683c" />
            <stop offset="100%" style="stop-color: #bc1888" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="6" fill="url(#ig)" />
        <path
          fill="#fff"
          d="M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zm0 7.9a3.1 3.1 0 1 1 0-6.2 3.1 3.1 0 0 1 0 6.2zm5-8.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0z"
        />
        <rect
          x="4.5"
          y="4.5"
          width="15"
          height="15"
          rx="3.5"
          fill="none"
          stroke="#fff"
          stroke-width="1.4"
        />
      </svg>
      <!-- tiktok -->
      <svg
        v-else-if="utmSvg('tiktok')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path fill="#25F4EE" d="M14.5 5.2c.8.8 1.8 1.3 3 1.4V9.1a4.7 4.7 0 0 1-3-.9v6.4a4.2 4.2 0 1 1-4.2-4.2c.2 0 .4 0 .6.1v2.1a2.1 2.1 0 1 0 2.1 2.1V5.2h1.5z" />
        <path fill="#FE2C55" d="M14.5 5.2h-1.5v2.1c1.2.1 2.2.6 3 1.4V6.6c-1.2-.1-2.2-.6-3-1.4z" />
        <path fill="#000" d="M11.4 13.5v-2.1c-.2 0-.4-.1-.6-.1a4.2 4.2 0 1 0 4.2 4.2v-6.4c-.8-.7-1.8-1.2-3-1.3v5.7a2.1 2.1 0 1 1-2.1-2.1v2.1z" opacity=".15" />
      </svg>
      <!-- linkedin -->
      <svg
        v-else-if="utmSvg('linkedin')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="4" fill="#0A66C2" />
        <path
          fill="#fff"
          d="M8.1 9.5H5.4V19h2.7V9.5zm-1.3-4.2c-.9 0-1.5.6-1.5 1.4 0 .8.6 1.4 1.5 1.4s1.5-.6 1.5-1.4c0-.8-.6-1.4-1.5-1.4zM19 19h-2.7v-4.8c0-1.1-.4-1.9-1.4-1.9-.8 0-1.2.5-1.4 1-.1.2-.1.5-.1.8V19h-2.7V9.5h2.6v1.2c.4-.6 1.1-1.3 2.5-1.3 1.8 0 3.2 1.2 3.2 3.8V19z"
        />
      </svg>
      <!-- twitter / X -->
      <svg
        v-else-if="utmSvg('twitter')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="5" fill="#000" />
        <path fill="#fff" d="M13.9 10.5 19.5 4h-1.3l-4.9 5.6L9.3 4H5l5.9 8.4L5 20h1.3l5.2-5.9 4.1 5.9H19l-5.1-7.5z" />
      </svg>
      <!-- youtube -->
      <svg
        v-else-if="utmSvg('youtube')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="5" fill="#FF0000" />
        <path fill="#fff" d="M10 8.5v7l6-3.5-6-3.5z" />
      </svg>
      <!-- pinterest -->
      <svg
        v-else-if="utmSvg('pinterest')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="11" fill="#BD081C" />
        <path
          fill="#fff"
          d="M12 6a4.2 4.2 0 0 0-1.7 8.1c-.1.5-.3 1.7-.3 2 0 .3.1.4.4.2.2-.2 1-1.2 1.4-1.8.1 0 .2 0 .3.1a4.2 4.2 0 1 0 0-8.6zm0 6.8a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"
        />
      </svg>
      <!-- snapchat -->
      <svg
        v-else-if="utmSvg('snapchat')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          fill="#FFFC00"
          stroke="#000"
          stroke-width="0.6"
          d="M12 3.5c2.2 0 3.5 1.4 3.5 3.6 0 .4 0 .8.1 1.1.2.9 1.1 1 1.8 1.1.3 0 .6.2.6.5 0 .4-.3.7-.9.8-1 .2-1.3.6-1.2 1.4.2 1.8-.8 3.3-2.6 3.5h-.6c-1.8-.2-2.8-1.7-2.6-3.5.1-.8-.2-1.2-1.2-1.4-.6-.1-.9-.4-.9-.8 0-.3.3-.5.6-.5.7-.1 1.6-.2 1.8-1.1.1-.3.1-.7.1-1.1 0-2.2 1.3-3.6 3.5-3.6z"
        />
      </svg>
      <!-- reddit -->
      <svg
        v-else-if="utmSvg('reddit')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="11" fill="#FF4500" />
        <ellipse cx="12" cy="14" rx="6" ry="4.5" fill="#fff" />
        <circle cx="9" cy="12" r="1.2" fill="#FF4500" />
        <circle cx="15" cy="12" r="1.2" fill="#FF4500" />
        <path fill="#FF4500" d="M12 8.5c-.8-1.2-2.5-1-3 .5l1.5.8c.3-.4 1-.4 1.5 0l1.5-.8c-.5-1.5-2.2-1.7-3-.5z" />
      </svg>
      <!-- telegram -->
      <svg
        v-else-if="utmSvg('telegram')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="11" fill="#26A5E4" />
        <path
          fill="#fff"
          d="M17.5 7.2 5.8 11.5c-.9.4-.9.9.2 1.1l2.5.8.9 2.7c.2.5.4.6.8.4l1.2-.9 2.1 1.6c.4.2.7.1.8-.5l1.5-7.2c.2-.8-.3-1.2-.8-.9z"
        />
      </svg>
      <!-- whatsapp -->
      <svg
        v-else-if="utmSvg('whatsapp')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="11" fill="#25D366" />
        <path
          fill="#fff"
          d="M12 5.5a6.3 6.3 0 0 0-5.4 9.6L5.5 18.5l3.5-1.1A6.3 6.3 0 1 0 12 5.5zm0 11.4a5.1 5.1 0 0 1-2.6-.7l-.2-.1-2 .6.7-1.9-.1-.2a5.1 5.1 0 1 1 4.2 2.3z"
        />
        <path
          fill="#fff"
          d="M9.8 8.9c-.1-.3-.3-.3-.5-.3h-.4c-.2 0-.4.1-.5.3-.2.5-.7 1.6-.7 2.2 0 .8.4 1.5 1 2.1 1 1 2.8 1.6 3.9 1.6.6 0 1.7-.5 2.2-.7.3-.1.4-.3.4-.5v-.4c0-.2-.1-.4-.3-.5l-1-.5c-.2-.1-.4 0-.5.1l-.4.5c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-1.6-1-.4-.4-.7-.9-.8-1.2 0-.2 0-.4.2-.5l.4-.4c.1-.1.2-.3.1-.5l-.5-1z"
        />
      </svg>
      <!-- yandex -->
      <svg
        v-else-if="utmSvg('yandex')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="4" fill="#FC3F1D" />
        <path fill="#fff" d="M8.5 5.5h3.2c2.5 0 4 1.3 4 3.4 0 2.2-1.5 3.5-4 3.5H11v3.1H8.5V5.5zm3 5.2c1.2 0 1.9-.6 1.9-1.7 0-1.1-.7-1.7-1.9-1.7H11v3.4h.5z" />
      </svg>
      <!-- email -->
      <svg
        v-else-if="utmSvg('email')"
        class="tb-svg tb-svg-muted"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="4" fill="color-mix(in srgb, var(--ams-accent) 35%, var(--ams-bg))" />
        <path
          fill="currentColor"
          d="M4.5 7.5h15v9h-15v-9zm1.5 1.2v.6l5.2 3.5c.5.3 1.1.3 1.6 0l5.2-3.5v-.6h-12zm0 2.4v4.9h12v-4.9l-4.4 3c-1 .7-2.2.7-3.2 0l-4.4-3z"
        />
      </svg>
      <!-- generic source -->
      <svg
        v-else
        class="tb-svg tb-svg-muted"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.45" />
        <path
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          d="M8 12h8M12 8v8"
          opacity="0.45"
        />
      </svg>
    </span>

    <span
      v-if="browserIconKey"
      class="tb"
      :title="browserIconTitle || undefined"
      role="img"
      :aria-label="browserIconTitle || 'Browser'"
    >
      <!-- chrome -->
      <svg
        v-if="brSvg('chrome')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="#fff" />
        <path
          fill="#EA4335"
          d="M12 12 4.5 6.5A10 10 0 0 1 12 2c3.2 0 6 1.5 7.8 3.8L12 12z"
        />
        <path fill="#FBBC04" d="M12 12l7.8 9.2A10 10 0 0 0 22 12c0-1.7-.4-3.3-1.2-4.7L12 12z" />
        <path fill="#34A853" d="M12 12 4.5 17.5A10 10 0 0 1 2 12c0-3.4 1.7-6.4 4.3-8.2L12 12z" />
        <circle cx="12" cy="12" r="3.5" fill="#4285F4" />
        <circle cx="12" cy="12" r="2" fill="#fff" />
      </svg>
      <!-- firefox -->
      <svg
        v-else-if="brSvg('firefox')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="#FF7139" />
        <path
          fill="#FFBD4F"
          d="M12 4.5c2.5 0 4.7 1.2 6 3.1-1.5-.8-3.2-.5-4.3.4 1.2.1 2.3.6 3.1 1.4-.9-.1-1.8.1-2.6.5 2.1 1.2 3.2 3.5 2.8 5.8-.4-1.4-1.2-2.5-2.3-3.2.3 1.5.1 3-.6 4.3-1.3-2.5-1.1-5.5.6-7.7-1.8 1-3.1 2.8-3.4 5-.3-1.8.2-3.6 1.3-5-2.5 1.4-4 4-3.6 6.8C6.8 14 6 12.6 5.8 11c-.1 3.1 1.5 5.9 4 7.5-.8-1.2-1.2-2.6-1.1-4 1.2 2.8 3.8 4.7 6.8 4.9-4.2.3-8-2.5-8.8-6.7-.2 2.6.6 5.2 2.2 7.3C7.5 21.5 9.7 22.5 12 22.5c4.7 0 8.5-3.8 8.5-8.5 0-4.5-3.5-8.2-8-8.5z"
        />
      </svg>
      <!-- safari -->
      <svg
        v-else-if="brSvg('safari')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="#E8E8E8" />
        <circle cx="12" cy="12" r="8" fill="none" stroke="#ccc" stroke-width="0.5" />
        <path fill="#1B9AF0" d="M12 6l1.2 4.8L18 12l-4.8 1.2L12 18l-1.2-4.8L6 12l4.8-1.2z" />
        <circle cx="12" cy="12" r="1.8" fill="#fff" stroke="#333" stroke-width="0.4" />
      </svg>
      <!-- edge -->
      <svg
        v-else-if="brSvg('edge')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          fill="#0078D4"
          d="M21 8.5c-.3-2.5-2.2-4.5-5.5-4.5-3.4 0-6 2.2-6 5.5h3c0-1.8 1.4-2.8 3-2.8 1.8 0 3 1 3 2.8 0 5-12 2.5-12 9.5h18v-2c0-4-6.5-3.5-6.5-7 0-1.2.8-2 2-2.2z"
        />
        <path fill="#50E6FF" d="M3 15.5c0-3 4-4.5 7-4.5h2c-2.5 2-4 4.5-4 7.5H3v-3z" opacity=".9" />
      </svg>
      <!-- opera -->
      <svg
        v-else-if="brSvg('opera')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="#FF1B2D" />
        <ellipse cx="12" cy="12" rx="4" ry="7.5" fill="#fff" />
      </svg>
      <!-- brave -->
      <svg
        v-else-if="brSvg('brave')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path fill="#FB542B" d="M12 2l2.2 2.5L16.5 3l1.2 4.2L21 8.5l-1 5.5 2 4-5.5 2.5L12 22l-4.5-1.5L2 18l2-4-1-5.5L7.5 3 9.8 4.5 12 2z" />
        <path fill="#fff" d="M12 7.5l-2.5 3.5 1 4 1.5-1 1.5 1 1-4L12 7.5z" opacity=".25" />
      </svg>
      <!-- samsung -->
      <svg
        v-else-if="brSvg('samsung')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="24" height="24" rx="4" fill="#1428A0" />
        <ellipse cx="12" cy="12" rx="6" ry="7" fill="none" stroke="#fff" stroke-width="1.4" />
        <path fill="#fff" d="M9 9.5h6v5H9z" opacity=".35" />
      </svg>
      <!-- ie -->
      <svg
        v-else-if="brSvg('ie')"
        class="tb-svg"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="#00BCF2" />
        <path fill="#fff" d="M8 7h8v2h-3v8H8V7zm0 6h3v4H8v-4z" />
      </svg>
      <!-- generic browser -->
      <svg
        v-else
        class="tb-svg tb-svg-muted"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.5" />
        <path fill="currentColor" d="M3 8h18v1.5H3V8z" opacity="0.35" />
        <circle cx="6" cy="6.75" r="0.5" fill="currentColor" opacity="0.5" />
        <circle cx="8" cy="6.75" r="0.5" fill="currentColor" opacity="0.5" />
      </svg>
    </span>
  </div>
</template>

<style scoped>
.traffic-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.25rem;
}
.tb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
  border-radius: 6px;
  padding: 2px;
  background: color-mix(in srgb, var(--ams-text) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--ams-border) 80%, transparent);
}
.tb-svg {
  width: 18px;
  height: 18px;
  display: block;
  vertical-align: middle;
}
.tb-svg-muted {
  color: var(--ams-muted);
}
</style>
