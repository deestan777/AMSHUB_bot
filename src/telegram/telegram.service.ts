import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common"
import { InjectDataSource } from "@nestjs/typeorm"
import { DataSource } from "typeorm"
import { Telegraf, Context, Markup } from "telegraf"
import { FbCapiService } from "../fb-capi/fb-capi.service"
import { GoogleCapiService } from "../google-capi/google-capi.service"
import { LeadsService } from "../leads/leads.service"
import { UsersService } from "../users/users.service"
import { parseTelegramAdminIdsFromEnv } from "../auth/telegram-widget.util"
import { User, UserRole } from "../users/entities/user.entity"
import { DataScope } from "../common/data-scope"
import type { LeadListRow } from "../leads/leads.service"

@Injectable()
export class TelegramBotService
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(TelegramBotService.name)
  private bot?: Telegraf<Context>

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly fbCapi: FbCapiService,
    private readonly googleCapi: GoogleCapiService,
    private readonly leads: LeadsService,
    private readonly usersService: UsersService,
  ) {}

  /** Long polling стартує лише після живого з’єднання з PostgreSQL (уникаємо «Driver not Connected»). */
  private async waitForDatabaseReady(
    maxAttempts = 25,
    delayMs = 400,
  ): Promise<boolean> {
    for (let i = 1; i <= maxAttempts; i++) {
      try {
        await this.dataSource.query("SELECT 1")
        if (i > 1) {
          this.logger.log(`PostgreSQL готовий після ${i} спроб`)
        }
        return true
      } catch (e: any) {
        const msg = e?.message ?? String(e)
        this.logger.warn(
          `Очікування PostgreSQL (${i}/${maxAttempts}): ${msg}`,
        )
        await new Promise((r) => setTimeout(r, delayMs))
      }
    }
    return false
  }

  private adminIds(): number[] {
    return parseTelegramAdminIdsFromEnv()
  }

  private isEnvAdmin(ctx: Context): boolean {
    const uid = ctx.from?.id
    if (uid == null) {
      return false
    }
    return this.adminIds().includes(uid)
  }

  /** Доступ до даних: повний (адмін) або лише власні записи (buyer) */
  private async resolveDataScope(ctx: Context): Promise<DataScope | null> {
    const uid = ctx.from?.id
    if (uid != null && this.isEnvAdmin(ctx)) {
      return { kind: "all" }
    }
    const tgId = uid != null ? String(uid) : null
    if (!tgId) {
      return null
    }
    const user = await this.usersService.findByTelegramId(tgId)
    if (!user) {
      return null
    }
    if (user.role === UserRole.ADMIN) {
      return { kind: "all" }
    }
    return { kind: "owner", userId: user.id }
  }

  private async requireDataScope(ctx: Context): Promise<DataScope | null> {
    const scope = await this.resolveDataScope(ctx)
    if (scope) {
      return scope
    }
    const uid = ctx.from?.id
    const lines = [
      "Немає доступу до даних AMS.",
      "Варіанти:",
      "• Додайте ваш user id у TELEGRAM_ADMIN_IDS у .env (адмін), або",
      "• Щоб бачити лише свої пікселі/логи: акаунт у системі з role buyer та полем telegramId = вашому Telegram id (адмін може оновити PATCH /users/:id).",
      "",
      "Команда /myid покаже ваш id для .env або для адміністратора.",
    ]
    if (uid != null) {
      lines.splice(1, 0, `Ваш Telegram user id: ${uid}`)
    }
    await ctx.reply(lines.join("\n"))
    return null
  }

  private linkedUserLabel(user: User | null): string {
    if (!user) {
      return ""
    }
    return `${user.role === UserRole.ADMIN ? "Адмін" : "Баєр"} (${user.email})`
  }

  async onModuleInit() {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
    if (!token) {
      this.logger.warn("TELEGRAM_BOT_TOKEN не задано — бот вимкнено")
      return
    }
    const admins = this.adminIds()
    if (!admins.length) {
      this.logger.warn(
        "TELEGRAM_ADMIN_IDS порожній — нові адміни лише через акаунт з telegramId у БД",
      )
    } else if (process.env.NODE_ENV === "development") {
      this.logger.log(
        `Telegram: TELEGRAM_ADMIN_IDS (${admins.length}): ${admins.join(", ")}`,
      )
    }

    this.bot = new Telegraf(token)

    this.bot.command("myid", async (ctx) => {
      const id = ctx.from?.id
      const uname = ctx.from?.username
        ? `@${ctx.from.username}`
        : ctx.from?.first_name || "—"
      await ctx.reply(
        [
          "Ваші дані в Telegram:",
          id != null ? `user id: ${id}` : "user id: (немає)",
          `ім’я / username: ${uname}`,
          "",
          "Для адміна в .env: TELEGRAM_ADMIN_IDS=<цей id>",
          "Для баєра: адмін оновлює користувача PATCH /users/:id з telegramId = цей id (лише цифри).",
        ].join("\n"),
      )
    })

    this.bot.command("start", async (ctx) => {
      const scope = await this.resolveDataScope(ctx)
      const uid = ctx.from?.id
      const linked =
        uid != null
          ? await this.usersService.findByTelegramId(String(uid))
          : null
      if (!scope) {
        await ctx.reply(
          [
            "AMS бот.",
            "",
            "Щоб отримати доступ до статистики та логів:",
            "• адмін: id у TELEGRAM_ADMIN_IDS, або",
            "• баєр: запис у БД users з вашим telegramId.",
            "",
            "/myid — показати ваш Telegram user id",
            "/help — довідка (після отримання доступу)",
          ].join("\n"),
        )
        return
      }
      const who = this.linkedUserLabel(linked)
      await ctx.reply(
        [
          who ? `Ви: ${who}` : "Режим: повний доступ (TELEGRAM_ADMIN_IDS).",
          "",
          this.helpText(scope),
          "",
          "Швидке меню (кнопки нижче) дублює розділи веб-панелі: Facebook / Google / ліди та деталі логів.",
        ].join("\n"),
        this.mainMenuMarkup(),
      )
    })

    this.bot.command("help", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply(this.helpText(scope))
    })

    this.bot.command("stats", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await this.replyStatsSummary(ctx, scope)
    })

    this.bot.command("pixels", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await this.replyPixelsList(ctx, scope)
    })

    this.bot.command("google_streams", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await this.replyGoogleStreamsList(ctx, scope)
    })

    this.bot.command("fb_logs", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const n = parts[1] ? parseInt(parts[1], 10) : 12
      const limit = Number.isFinite(n) ? Math.min(Math.max(n, 1), 40) : 12
      await this.replyFbLogsList(ctx, scope, limit)
    })

    this.bot.command("google_logs", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const n = parts[1] ? parseInt(parts[1], 10) : 12
      const limit = Number.isFinite(n) ? Math.min(Math.max(n, 1), 40) : 12
      await this.replyGoogleMpLogsList(ctx, scope, limit)
    })

    this.bot.command("leads_count", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      try {
        const n = await this.leads.count(scope)
        await ctx.reply(
          scope.kind === "all"
            ? `Ліди (усього): ${n}`
            : `Ваші ліди: ${n}`,
        )
      } catch (e: any) {
        await ctx.reply(`Помилка: ${e?.message ?? e}`)
      }
    })

    this.bot.command("leads", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const n = parts[1] ? parseInt(parts[1], 10) : 24
      const limit = Number.isFinite(n) ? Math.min(Math.max(n, 1), 35) : 24
      await this.replyLeadsPage(ctx, scope, limit)
    })

    this.bot.command("menu", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Меню AMS (як у веб-панелі):", this.mainMenuMarkup())
    })

    this.bot.command("fb_log", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const id = parts[1] ? parseInt(parts[1], 10) : NaN
      if (!Number.isFinite(id)) {
        await ctx.reply("Формат: /fb_log <id> (id зі списку /fb_logs або кнопки).")
        return
      }
      await this.replyFbLogDetail(ctx, scope, id)
    })

    this.bot.command("google_log", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const id = parts[1] ? parseInt(parts[1], 10) : NaN
      if (!Number.isFinite(id)) {
        await ctx.reply("Формат: /google_log <id> (id зі списку /google_logs або кнопки).")
        return
      }
      await this.replyGoogleLogDetail(ctx, scope, id)
    })

    this.bot.action(/^nav:main$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Головне меню:", this.mainMenuMarkup())
    })

    this.bot.action(/^nav:stats$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await this.replyStatsSummary(ctx, scope)
    })

    this.bot.action(/^nav:help$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply(this.helpText(scope))
    })

    this.bot.action(/^nav:fb$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Facebook CAPI:", this.fbSubMenuMarkup())
    })

    this.bot.action(/^nav:gg$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Google GA4 (Measurement Protocol):", this.googleSubMenuMarkup())
    })

    this.bot.action(/^nav:leads$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Ліди:", this.leadsSubMenuMarkup())
    })

    this.bot.action(/^fb:pixels$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await this.replyPixelsList(ctx, scope)
    })

    this.bot.action(/^fb:logs:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const limit = Math.min(Math.max(parseInt(ctx.match![1], 10), 1), 40)
      await this.replyFbLogsList(ctx, scope, limit)
    })

    this.bot.action(/^fb:ld:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const id = parseInt(ctx.match![1], 10)
      await this.replyFbLogDetail(ctx, scope, id)
    })

    this.bot.action(/^gg:streams$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await this.replyGoogleStreamsList(ctx, scope)
    })

    this.bot.action(/^gg:logs:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const limit = Math.min(Math.max(parseInt(ctx.match![1], 10), 1), 40)
      await this.replyGoogleMpLogsList(ctx, scope, limit)
    })

    this.bot.action(/^gg:ld:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const id = parseInt(ctx.match![1], 10)
      await this.replyGoogleLogDetail(ctx, scope, id)
    })

    this.bot.action(/^ld:list:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const limit = Math.min(Math.max(parseInt(ctx.match![1], 10), 1), 35)
      await this.replyLeadsPage(ctx, scope, limit)
    })

    this.bot.action(/^ld:count$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      try {
        const n = await this.leads.count(scope)
        await ctx.reply(
          scope.kind === "all"
            ? `Ліди (усього): ${n}`
            : `Ваші ліди: ${n}`,
        )
      } catch (e: any) {
        await ctx.reply(`Помилка: ${e?.message ?? e}`)
      }
    })

    this.bot.catch((err) => {
      this.logger.error(err)
    })
  }

  async onApplicationBootstrap() {
    if (!this.bot) {
      return
    }
    const ok = await this.waitForDatabaseReady()
    if (!ok) {
      this.logger.error(
        "Telegram: PostgreSQL недоступна — long polling не запущено. Перевірте .env (DB_*) і що сервер БД запущений.",
      )
      return
    }
    void this.bot
      .launch()
      .then(() => this.logger.log("Telegram бот запущено (long polling)"))
      .catch((e: any) => {
        this.logger.error(
          `Не вдалося запустити Telegram бота: ${e?.message ?? e}`,
        )
        this.bot = undefined
      })
  }

  private mainMenuMarkup() {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback("📊 Статистика", "nav:stats"),
        Markup.button.callback("❓ Довідка", "nav:help"),
      ],
      [
        Markup.button.callback("📷 Facebook", "nav:fb"),
        Markup.button.callback("📈 Google", "nav:gg"),
      ],
      [Markup.button.callback("👥 Ліди", "nav:leads")],
    ])
  }

  private fbSubMenuMarkup() {
    return Markup.inlineKeyboard([
      [Markup.button.callback("Список пікселів", "fb:pixels")],
      [
        Markup.button.callback("Логи ×12", "fb:logs:12"),
        Markup.button.callback("Логи ×24", "fb:logs:24"),
      ],
      [Markup.button.callback("◀️ У головне меню", "nav:main")],
    ])
  }

  private googleSubMenuMarkup() {
    return Markup.inlineKeyboard([
      [Markup.button.callback("Список стрімів", "gg:streams")],
      [
        Markup.button.callback("MP логи ×12", "gg:logs:12"),
        Markup.button.callback("MP логи ×24", "gg:logs:24"),
      ],
      [Markup.button.callback("◀️ У головне меню", "nav:main")],
    ])
  }

  private leadsSubMenuMarkup() {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback("Останні 12", "ld:list:12"),
        Markup.button.callback("Останні 24", "ld:list:24"),
      ],
      [Markup.button.callback("Кількість лідів", "ld:count")],
      [Markup.button.callback("◀️ У головне меню", "nav:main")],
    ])
  }

  private fbLogDetailButtons() {
    return Markup.inlineKeyboard([
      [Markup.button.callback("◀️ FB меню", "nav:fb")],
      [Markup.button.callback("◀️ Головне меню", "nav:main")],
    ])
  }

  private googleLogDetailButtons() {
    return Markup.inlineKeyboard([
      [Markup.button.callback("◀️ Google меню", "nav:gg")],
      [Markup.button.callback("◀️ Головне меню", "nav:main")],
    ])
  }

  private async replyStatsSummary(ctx: Context, scope: DataScope) {
    try {
      const pixels = await this.fbCapi.countPixels(scope)
      const fbLogs = await this.fbCapi.countLogs(scope)
      const streams = await this.googleCapi.countStreams(scope)
      const mpLogs = await this.googleCapi.countMpLogs(scope)
      const lines = [
        scope.kind === "all"
          ? "Статистика AMS (усі користувачі):"
          : "Ваша статистика:",
        `• FB пікселі: ${pixels}`,
        `• FB CAPI логи: ${fbLogs}`,
        `• Google GA4 стріми: ${streams}`,
        `• Google MP логи: ${mpLogs}`,
      ]
      if (scope.kind === "all") {
        const leads = await this.leads.count()
        lines.splice(1, 0, `• Ліди: ${leads}`)
      }
      await ctx.reply(lines.join("\n"))
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyPixelsList(ctx: Context, scope: DataScope) {
    try {
      const list = await this.fbCapi.findAllPixels(scope)
      if (!list.length) {
        await ctx.reply("Пікселів немає.")
        return
      }
      const lines = list.map(
        (p) =>
          `#${p.id} pixel_id=${p.pixel_id}${p.ownerId != null ? ` owner=${p.ownerId}` : " (без owner)"}`,
      )
      await this.replyChunked(
        ctx,
        ["Facebook пікселі:", ...lines].join("\n"),
        3900,
        this.fbSubMenuMarkup(),
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyGoogleStreamsList(ctx: Context, scope: DataScope) {
    try {
      const list = await this.googleCapi.findAllStreams(scope)
      if (!list.length) {
        await ctx.reply("GA4 стрімів немає.")
        return
      }
      const lines = list.map(
        (s) =>
          `#${s.id} ${s.measurement_id}${s.label ? ` (${s.label})` : ""}`,
      )
      await this.replyChunked(
        ctx,
        ["Google GA4 (Measurement Protocol):", ...lines].join("\n"),
        3900,
        this.googleSubMenuMarkup(),
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyFbLogsList(ctx: Context, scope: DataScope, limit: number) {
    try {
      const logs = await this.fbCapi.findAllLogs({ limit }, scope)
      if (!logs.length) {
        await ctx.reply("Логів немає.", this.fbSubMenuMarkup())
        return
      }
      const head = logs.slice(0, limit)
      const lines = head.map(
        (l) =>
          `#${l.id} ${l.event_name} pixel=${l.pixel_id} ${l.click_id || "-"}`,
      )
      const row = head.slice(0, 8).map((l) =>
        Markup.button.callback(`#${l.id}`, `fb:ld:${l.id}`),
      )
      const kb = Markup.inlineKeyboard([
        row,
        [
          Markup.button.callback("◀️ FB меню", "nav:fb"),
          Markup.button.callback("Головне", "nav:main"),
        ],
      ])
      await this.replyChunked(
        ctx,
        [`Останні FB CAPI логи (до ${limit}). Натисніть id для JSON (як «Деталі» у вебі):`, ...lines].join("\n"),
        3900,
        kb,
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyGoogleMpLogsList(
    ctx: Context,
    scope: DataScope,
    limit: number,
  ) {
    try {
      const logs = await this.googleCapi.findAllMpLogs({ limit }, scope)
      if (!logs.length) {
        await ctx.reply("Логів MP немає.", this.googleSubMenuMarkup())
        return
      }
      const head = logs.slice(0, limit)
      const lines = head.map(
        (l) =>
          `#${l.id} ${l.event_name} ${l.measurement_id} http=${l.response_status} ok=${l.ok}`,
      )
      const row = head.slice(0, 8).map((l) =>
        Markup.button.callback(`#${l.id}`, `gg:ld:${l.id}`),
      )
      const kb = Markup.inlineKeyboard([
        row,
        [
          Markup.button.callback("◀️ Google меню", "nav:gg"),
          Markup.button.callback("Головне", "nav:main"),
        ],
      ])
      await this.replyChunked(
        ctx,
        [`Останні Google MP логи (до ${limit}). Натисніть id для деталей:`, ...lines].join("\n"),
        3900,
        kb,
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyFbLogDetail(ctx: Context, scope: DataScope, id: number) {
    try {
      const log = await this.fbCapi.findLogByIdForScope(id, scope)
      if (!log) {
        await ctx.reply("Запис не знайдено або немає доступу.")
        return
      }
      const payload = {
        fb_response_body: log.fb_response_body,
        request_body: log.request_body,
        fb_request_body: log.fb_request_body,
      }
      let s = JSON.stringify(payload, null, 2)
      if (s.length > 3800) {
        s = `${s.slice(0, 3800)}\n…(обрізано)`
      }
      await ctx.reply(`FB CAPI log #${id}:\n${s}`, this.fbLogDetailButtons())
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyGoogleLogDetail(ctx: Context, scope: DataScope, id: number) {
    try {
      const log = await this.googleCapi.findMpLogByIdForScope(id, scope)
      if (!log) {
        await ctx.reply("Запис не знайдено або немає доступу.")
        return
      }
      const payload = {
        response_status: log.response_status,
        ok: log.ok,
        response_body: log.response_body,
        request_body: log.request_body,
      }
      let s = JSON.stringify(payload, null, 2)
      if (s.length > 3800) {
        s = `${s.slice(0, 3800)}\n…(обрізано)`
      }
      await ctx.reply(`Google MP log #${id}:\n${s}`, this.googleLogDetailButtons())
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyLeadsPage(ctx: Context, scope: DataScope, limit: number) {
    try {
      const { items: rows } = await this.leads.findPageForScope(
        scope,
        {},
        1,
        limit,
        undefined,
      )
      const head = rows as LeadListRow[]
      if (!head.length) {
        await ctx.reply("Лідів немає.", this.leadsSubMenuMarkup())
        return
      }
      const lines = head.map((l) => this.formatLeadTelegramLine(l))
      const title =
        scope.kind === "all"
          ? `Останні ліди (до ${limit}, усі баєри):`
          : `Ваші останні ліди (до ${limit}):`
      await this.replyChunked(
        ctx,
        [title, ...lines].join("\n"),
        3900,
        this.leadsSubMenuMarkup(),
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyChunked(
    ctx: Context,
    text: string,
    max = 3900,
    extra?: Parameters<Context["reply"]>[1],
  ) {
    if (text.length <= max) {
      await ctx.reply(text, extra)
      return
    }
    await ctx.reply(text.slice(0, max), extra)
    let i = max
    while (i < text.length) {
      await ctx.reply(text.slice(i, i + max))
      i += max
    }
  }

  private formatLeadTelegramLine(l: LeadListRow): string {
    const d = l.display
    const flags = d?.flagsLine ?? "—"
    const name = (l.fullName || "—").replace(/\s+/g, " ").slice(0, 26)
    const ph = (l.phone || "—").replace(/\s/g, "").slice(0, 18)
    const dom = (l.domain || "—").slice(0, 22)
    const buyer =
      l.owner?.email != null
        ? ` | баєр:${String(l.owner.email).split("@")[0]}`
        : ""
    const utm =
      d?.utmSummary && d.utmSummary.length > 0
        ? ` | utm:${d.utmSummary.slice(0, 36)}`
        : ""
    return `#${l.id} ${flags} | ${name} | ${ph} | ${dom}${buyer}${utm}`
  }

  private helpText(scope: DataScope): string {
    const base = [
      "/menu — головне меню з кнопками (як вкладки FB/Google/ліди у вебі)",
      "/stats — лічильники (для адміна включає ліди)",
      "/pixels — FB пікселі",
      "/google_streams — GA4 стріми",
      "/fb_logs [N] — останні N FB логів + кнопки id → JSON",
      "/fb_log <id> — деталі одного FB логу",
      "/google_logs [N] — останні N MP логів + кнопки id",
      "/google_log <id> — деталі одного MP логу",
      "/leads [N] — останні ліди з прапорами (geo/тел/мова), N за замовч. 24, макс. 35",
      "/leads_count — кількість лідів (усі / лише ваші)",
      "/myid — ваш Telegram user id",
    ]
    base.push("/help — ця довідка")
    return ["Команди:", ...base.map((c) => `• ${c}`)].join("\n")
  }

  async onModuleDestroy() {
    if (!this.bot) {
      return
    }
    try {
      this.bot.stop("SIGTERM")
      this.logger.log("Telegram бот зупинено")
    } catch {
      /* e2e / швидке закриття: long polling міг ще не стартувати */
    }
    this.bot = undefined
  }
}
