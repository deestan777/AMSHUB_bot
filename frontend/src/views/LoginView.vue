<template>
  <div class="login">
    <div class="card">
      <h2>Вхід</h2>
      <p class="hint">Основний спосіб — email і пароль (користувач з роллю admin).</p>

      <form class="form" @submit.prevent="submitEmail">
        <label class="field">
          <span>Email</span>
          <input
            v-model="email"
            type="email"
            autocomplete="username"
            required
            placeholder="you@example.com"
          />
        </label>
        <label class="field">
          <span>Пароль</span>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
          />
        </label>
        <button type="submit" class="btn primary" :disabled="loading">
          {{ loading ? "Вхід…" : "Увійти" }}
        </button>
      </form>

      <p v-if="err" class="error">{{ err }}</p>

      <div class="optional">
        <button type="button" class="btn linkish" @click="toggleTelegram">
          {{
            showTelegram
              ? "▼ Сховати вхід через Telegram"
              : "▸ Додатково: увійти через Telegram"
          }}
        </button>

        <template v-if="showTelegram">
          <p class="hint small">
            Для <strong>адміна</strong> з <code>TELEGRAM_ADMIN_IDS</code> або для
            користувача, у якого в БД вже записано <code>telegramId</code> (баєр —
            через PATCH <code>/users/:id</code>). Потрібні домен у BotFather і
            <code>VITE_TELEGRAM_BOT_USERNAME</code> у <code>frontend/.env</code>.
          </p>
          <p v-if="!botName" class="notice">
            Telegram не налаштовано: додайте
            <code>VITE_TELEGRAM_BOT_USERNAME</code> і перезапустіть Vite.
          </p>
          <div id="tg-login" class="tg-slot" />
          <p class="fine-print">
            Якщо кнопки немає — перевірте домен бота (напр.
            <code>127.0.0.1</code> для тесту).
          </p>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from "vue"
import { useRouter } from "vue-router"
import { useAuthStore } from "../stores/auth"
import api from "../api/http"

const email = ref("")
const password = ref("")
const err = ref("")
const loading = ref(false)
const showTelegram = ref(false)

const botName = (import.meta.env.VITE_TELEGRAM_BOT_USERNAME || "").trim()

const router = useRouter()
const auth = useAuthStore()

async function submitEmail() {
  err.value = ""
  loading.value = true
  try {
    const { data } = await api.post("/auth/login", {
      email: email.value.trim(),
      password: password.value,
    })
    auth.setSession(data)
    router.push({ name: "dashboard" })
  } catch (e) {
    err.value =
      e.response?.data?.message ||
      e.message ||
      "Невірний email або пароль"
  } finally {
    loading.value = false
  }
}

function buildPayload(user) {
  const o = {
    id: String(user.id),
    auth_date: String(user.auth_date),
    hash: String(user.hash),
  }
  if (user.first_name != null) o.first_name = String(user.first_name)
  if (user.last_name != null) o.last_name = String(user.last_name)
  if (user.username != null) o.username = String(user.username)
  if (user.photo_url != null) o.photo_url = String(user.photo_url)
  return o
}

function toggleTelegram() {
  showTelegram.value = !showTelegram.value
  if (!showTelegram.value) {
    delete window.onTelegramAuth
  }
}

watch(showTelegram, async (open) => {
  if (!open || !botName) return
  await nextTick()
  const el = document.getElementById("tg-login")
  if (!el) return
  el.innerHTML = ""

  window.onTelegramAuth = async (user) => {
    // #region agent log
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
          location: "LoginView.vue:onTelegramAuth",
          message: "Telegram widget callback invoked",
          data: {
            hasUser: !!user,
            payloadKeys: Object.keys(buildPayload(user || {})).length,
            hasBotName: !!botName,
          },
          timestamp: Date.now(),
        }),
      },
    ).catch(() => {})
    // #endregion
    err.value = ""
    try {
      const { data } = await api.post("/auth/telegram", buildPayload(user))
      // #region agent log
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
            location: "LoginView.vue:onTelegramAuth",
            message: "Telegram backend login succeeded",
            data: {
              role: data?.user?.role,
              hasAccessToken: !!data?.access_token,
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {})
      // #endregion
      auth.setSession(data)
      router.push({ name: "dashboard" })
    } catch (e) {
      err.value =
        e.response?.data?.message ||
        e.message ||
        "Помилка входу через Telegram"
      // #region agent log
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
            location: "LoginView.vue:onTelegramAuth",
            message: "Telegram backend login failed",
            data: {
              status: e?.response?.status,
              hasErrorMessage: !!(e?.response?.data?.message || e?.message),
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {})
      // #endregion
    }
  }

  const script = document.createElement("script")
  script.src = "https://telegram.org/js/telegram-widget.js?22"
  script.async = true
  script.setAttribute("data-telegram-login", botName)
  script.setAttribute("data-size", "medium")
  script.setAttribute("data-userpic", "true")
  script.setAttribute("data-request-access", "write")
  script.setAttribute("data-onauth", "onTelegramAuth")
  el.appendChild(script)
})

onBeforeUnmount(() => {
  delete window.onTelegramAuth
})
</script>

<style scoped>
.login {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}
.card {
  background: #16181c;
  border: 1px solid #2f3336;
  border-radius: 12px;
  padding: 2rem;
  max-width: 420px;
  width: 100%;
}
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.35rem;
}
.hint {
  color: #8b98a5;
  font-size: 0.9rem;
  line-height: 1.45;
  margin-bottom: 1rem;
}
.hint.small {
  margin-top: 0.75rem;
  margin-bottom: 0.5rem;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: #8b98a5;
}
.field input {
  background: #0f1419;
  border: 1px solid #38444d;
  border-radius: 8px;
  padding: 0.6rem 0.75rem;
  color: #e7e9ea;
  font-size: 1rem;
}
.field input:focus {
  outline: none;
  border-color: #1d9bf0;
}
.btn {
  cursor: pointer;
  border-radius: 8px;
  font-size: 0.95rem;
}
.btn.primary {
  margin-top: 0.25rem;
  padding: 0.65rem 1rem;
  background: #1d9bf0;
  color: #fff;
  border: none;
  font-weight: 600;
}
.btn.primary:hover:not(:disabled) {
  background: #1a8cd8;
}
.btn.primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn.linkish {
  margin-top: 1.25rem;
  width: 100%;
  text-align: left;
  padding: 0.5rem 0;
  background: none;
  border: none;
  color: #1d9bf0;
  font-size: 0.9rem;
}
.btn.linkish:hover {
  text-decoration: underline;
}
.optional {
  border-top: 1px solid #2f3336;
  margin-top: 1.25rem;
  padding-top: 0.25rem;
}
.tg-slot {
  min-height: 44px;
  margin: 0.75rem 0;
}
.error {
  color: #f4212e;
  font-size: 0.9rem;
  margin-top: 0.75rem;
}
.notice {
  background: rgba(29, 155, 240, 0.08);
  border: 1px solid #38444d;
  border-radius: 8px;
  padding: 0.65rem 0.75rem;
  font-size: 0.85rem;
  color: #8b98a5;
  margin-top: 0.5rem;
}
.fine-print {
  font-size: 0.75rem;
  color: #6e767d;
  margin-top: 0.75rem;
  line-height: 1.4;
}
code {
  font-size: 0.85em;
  background: #0f1419;
  padding: 0.1em 0.35em;
  border-radius: 4px;
}
</style>
