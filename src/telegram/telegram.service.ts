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
import { LeadStatus } from "../leads/entities/lead.entity"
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

  /** Профіль баєра за scope (для перевірки каналів FB/GA/без джерела). */
  private async buyerProfile(scope: DataScope): Promise<User | null> {
    if (scope.kind !== "owner") {
      return null
    }
    return this.usersService.findById(scope.userId)
  }

  private async assertFbAccess(ctx: Context, scope: DataScope): Promise<boolean> {
    if (scope.kind === "all") {
      return true
    }
    const u = await this.buyerProfile(scope)
    if (u && u.buyerFbEnabled === false) {
      await ctx.reply(
        "У вашому акаунті вимкнено Facebook. Зверніться до адміністратора.",
      )
      return false
    }
    return true
  }

  private async assertGoogleAccess(
    ctx: Context,
    scope: DataScope,
  ): Promise<boolean> {
    if (scope.kind === "all") {
      return true
    }
    const u = await this.buyerProfile(scope)
    if (u && u.buyerGoogleEnabled === false) {
      await ctx.reply(
        "У вашому акаунті вимкнено Google / GA4. Зверніться до адміністратора.",
      )
      return false
    }
    return true
  }

  /** Чи показувати фільтр «без джерела» у лідах (як у вебі). */
  private async buyerShowsNoSourceTraffic(scope: DataScope): Promise<boolean> {
    if (scope.kind === "all") {
      return true
    }
    const u = await this.buyerProfile(scope)
    return u == null || u.buyerNoSourceEnabled !== false
  }

  private async requireFullAdmin(
    ctx: Context,
  ): Promise<DataScope | null> {
    const scope = await this.requireDataScope(ctx)
    if (!scope || scope.kind !== "all") {
      await ctx.reply("Ця дія доступна лише адміністратору.")
      return null
    }
    return scope
  }

  private channelLine(
    u: Pick<
      User,
      "buyerFbEnabled" | "buyerGoogleEnabled" | "buyerNoSourceEnabled"
    >,
  ): string {
    const fb = u.buyerFbEnabled !== false ? "✓" : "✗"
    const gg = u.buyerGoogleEnabled !== false ? "✓" : "✗"
    const ns = u.buyerNoSourceEnabled !== false ? "✓" : "✗"
    return `FB ${fb} · GA ${gg} · без джерела ${ns}`
  }

  private async buildMainMenu(scope: DataScope) {
    let showFb = true
    let showGg = true
    if (scope.kind === "owner") {
      const u = await this.buyerProfile(scope)
      if (u) {
        showFb = u.buyerFbEnabled !== false
        showGg = u.buyerGoogleEnabled !== false
      }
    }
    const row1 = [
      Markup.button.callback("📊 Статистика", "nav:stats"),
      Markup.button.callback("❓ Довідка", "nav:help"),
    ]
    const row2: ReturnType<typeof Markup.button.callback>[] = []
    if (showFb) {
      row2.push(Markup.button.callback("📷 Facebook", "nav:fb"))
    }
    if (showGg) {
      row2.push(Markup.button.callback("📈 Google", "nav:gg"))
    }
    const rows = [row1]
    if (row2.length) {
      rows.push(row2)
    }
    rows.push([Markup.button.callback("👥 Ліди", "nav:leads")])
    if (scope.kind === "all") {
      rows.push([
        Markup.button.callback("👤 Користувачі (адмін)", "nav:admusers"),
      ])
    }
    return Markup.inlineKeyboard(rows)
  }

  private async buildLeadsMenu(scope: DataScope) {
    let showFbTraffic = true
    let showGgTraffic = true
    if (scope.kind === "owner") {
      const u = await this.buyerProfile(scope)
      if (u) {
        showFbTraffic = u.buyerFbEnabled !== false
        showGgTraffic = u.buyerGoogleEnabled !== false
      }
    }
    const showNs = await this.buyerShowsNoSourceTraffic(scope)
    const trafficRow1: ReturnType<typeof Markup.button.callback>[] = [
      Markup.button.callback("Трафік: усі", "ld:tr:all:24"),
    ]
    if (showFbTraffic) {
      trafficRow1.push(Markup.button.callback("FB", "ld:tr:facebook:24"))
    }
    if (showGgTraffic) {
      trafficRow1.push(Markup.button.callback("Google", "ld:tr:google:24"))
    }
    const trafficRow2 = showNs
      ? [Markup.button.callback("Без джерела", "ld:tr:nosource:24")]
      : []
    return Markup.inlineKeyboard([
      [
        Markup.button.callback("Останні 12", "ld:list:12"),
        Markup.button.callback("Останні 24", "ld:list:24"),
      ],
      trafficRow1,
      ...(trafficRow2.length ? [trafficRow2] : []),
      [Markup.button.callback("Кількість лідів", "ld:count")],
      [Markup.button.callback("◀️ У головне меню", "nav:main")],
    ])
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
        await this.buildMainMenu(scope),
      )
    })

    this.bot.command("help", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply(this.helpText(scope))
    })

    this.bot.command("users", async (ctx) => {
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      await this.replyAdminUsersList(ctx)
    })

    this.bot.command("user", async (ctx) => {
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const id = parts[1] ? parseInt(parts[1], 10) : NaN
      if (!Number.isFinite(id)) {
        await ctx.reply("Формат: /user <id> (id зі списку /users).")
        return
      }
      await this.replyAdminUserCard(ctx, id)
    })

    this.bot.command("lead", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const raw = ctx.message && "text" in ctx.message ? ctx.message.text : ""
      const parts = raw.trim().split(/\s+/)
      const id = parts[1] ? parseInt(parts[1], 10) : NaN
      if (!Number.isFinite(id)) {
        await ctx.reply("Формат: /lead <id> — картка ліда та зміна статусу.")
        return
      }
      await this.replyLeadCard(ctx, scope, id)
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
      if (!(await this.assertFbAccess(ctx, scope))) {
        return
      }
      await this.replyPixelsList(ctx, scope)
    })

    this.bot.command("google_streams", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      if (!(await this.assertGoogleAccess(ctx, scope))) {
        return
      }
      await this.replyGoogleStreamsList(ctx, scope)
    })

    this.bot.command("fb_logs", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      if (!(await this.assertFbAccess(ctx, scope))) {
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
      if (!(await this.assertGoogleAccess(ctx, scope))) {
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
      await this.replyLeadsPage(ctx, scope, limit, undefined)
    })

    this.bot.command("menu", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Меню AMS (як у веб-панелі):", await this.buildMainMenu(scope))
    })

    this.bot.command("fb_log", async (ctx) => {
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      if (!(await this.assertFbAccess(ctx, scope))) {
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
      if (!(await this.assertGoogleAccess(ctx, scope))) {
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
      await ctx.reply("Головне меню:", await this.buildMainMenu(scope))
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
      if (!(await this.assertFbAccess(ctx, scope))) {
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
      if (!(await this.assertGoogleAccess(ctx, scope))) {
        return
      }
      await ctx.reply("Google GA4 (Measurement Protocol):", this.googleSubMenuMarkup())
    })

    this.bot.action(/^nav:admusers$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      await this.replyAdminUsersList(ctx)
    })

    this.bot.action(/^nav:leads$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      await ctx.reply("Ліди:", await this.buildLeadsMenu(scope))
    })

    this.bot.action(/^fb:pixels$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      if (!(await this.assertFbAccess(ctx, scope))) {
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
      if (!(await this.assertFbAccess(ctx, scope))) {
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
      if (!(await this.assertFbAccess(ctx, scope))) {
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
      if (!(await this.assertGoogleAccess(ctx, scope))) {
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
      if (!(await this.assertGoogleAccess(ctx, scope))) {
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
      if (!(await this.assertGoogleAccess(ctx, scope))) {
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
      await this.replyLeadsPage(ctx, scope, limit, undefined)
    })

    this.bot.action(/^ld:tr:(all|facebook|google|nosource):(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const kind = ctx.match![1]
      const limit = Math.min(Math.max(parseInt(ctx.match![2], 10), 1), 35)
      let traffic: string | undefined
      if (kind === "facebook") {
        if (!(await this.assertFbAccess(ctx, scope))) {
          return
        }
        traffic = "facebook"
      } else if (kind === "google") {
        if (!(await this.assertGoogleAccess(ctx, scope))) {
          return
        }
        traffic = "google"
      } else if (kind === "nosource") {
        if (!(await this.buyerShowsNoSourceTraffic(scope))) {
          await ctx.reply("Фільтр «без джерела» вимкнено для вашого акаунта.")
          return
        }
        traffic = "nosource"
      } else {
        traffic = undefined
      }
      await this.replyLeadsPage(ctx, scope, limit, traffic)
    })

    this.bot.action(/^ld:s:(\d+):(new|contacted|qualified|lost|spam)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireDataScope(ctx)
      if (!scope) {
        return
      }
      const leadId = parseInt(ctx.match![1], 10)
      const st = ctx.match![2] as LeadStatus
      try {
        await this.leads.updateForScope(leadId, scope, { status: st })
        await ctx.reply(`Лід #${leadId}: статус оновлено → ${st}`)
        await this.replyLeadCard(ctx, scope, leadId)
      } catch (e: any) {
        await ctx.reply(`Помилка: ${e?.message ?? e}`)
      }
    })

    this.bot.action(/^au:v:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      const id = parseInt(ctx.match![1], 10)
      await this.replyAdminUserCard(ctx, id)
    })

    this.bot.action(/^au:fb:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      const id = parseInt(ctx.match![1], 10)
      await this.toggleUserBuyerChannel(ctx, id, "fb")
    })

    this.bot.action(/^au:gg:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      const id = parseInt(ctx.match![1], 10)
      await this.toggleUserBuyerChannel(ctx, id, "gg")
    })

    this.bot.action(/^au:ns:(\d+)$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      const id = parseInt(ctx.match![1], 10)
      await this.toggleUserBuyerChannel(ctx, id, "ns")
    })

    this.bot.action(/^au:list$/, async (ctx) => {
      await ctx.answerCbQuery()
      const scope = await this.requireFullAdmin(ctx)
      if (!scope) {
        return
      }
      await this.replyAdminUsersList(ctx)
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
      const lines: string[] =
        scope.kind === "all"
          ? ["Статистика AMS (усі користувачі):"]
          : ["Ваша статистика:"]
      if (scope.kind === "all") {
        lines.push(`• Ліди: ${await this.leads.count()}`)
        lines.push(`• FB пікселі: ${await this.fbCapi.countPixels(scope)}`)
        lines.push(`• FB CAPI логи: ${await this.fbCapi.countLogs(scope)}`)
        lines.push(`• Google GA4 стріми: ${await this.googleCapi.countStreams(scope)}`)
        lines.push(`• Google MP логи: ${await this.googleCapi.countMpLogs(scope)}`)
      } else {
        const u = await this.buyerProfile(scope)
        let showFb = true
        let showGg = true
        if (u) {
          showFb = u.buyerFbEnabled !== false
          showGg = u.buyerGoogleEnabled !== false
        }
        lines.push(`• Ліди: ${await this.leads.count(scope)}`)
        if (showFb) {
          lines.push(`• FB пікселі: ${await this.fbCapi.countPixels(scope)}`)
          lines.push(`• FB CAPI логи: ${await this.fbCapi.countLogs(scope)}`)
        }
        if (showGg) {
          lines.push(`• Google GA4 стріми: ${await this.googleCapi.countStreams(scope)}`)
          lines.push(`• Google MP логи: ${await this.googleCapi.countMpLogs(scope)}`)
        }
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

  private async replyLeadsPage(
    ctx: Context,
    scope: DataScope,
    limit: number,
    traffic?: string,
  ) {
    try {
      const { items: rows } = await this.leads.findPageForScope(
        scope,
        {},
        1,
        limit,
        undefined,
        traffic,
        undefined,
      )
      const head = rows as LeadListRow[]
      const trafficLabel =
        traffic === "facebook"
          ? " (трафік: Facebook)"
          : traffic === "google"
            ? " (трафік: Google)"
            : traffic === "nosource"
              ? " (без чіткого джерела)"
              : ""
      if (!head.length) {
        await ctx.reply(`Лідів немає${trafficLabel}.`, await this.buildLeadsMenu(scope))
        return
      }
      const lines = head.map((l) => this.formatLeadTelegramLine(l))
      const title =
        scope.kind === "all"
          ? `Останні ліди (до ${limit}, усі баєри)${trafficLabel}:`
          : `Ваші останні ліди (до ${limit})${trafficLabel}:`
      await this.replyChunked(
        ctx,
        [title, ...lines].join("\n"),
        3900,
        await this.buildLeadsMenu(scope),
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private leadDetailKeyboard(leadId: number) {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback("new", `ld:s:${leadId}:new`),
        Markup.button.callback("contacted", `ld:s:${leadId}:contacted`),
        Markup.button.callback("qualified", `ld:s:${leadId}:qualified`),
      ],
      [
        Markup.button.callback("lost", `ld:s:${leadId}:lost`),
        Markup.button.callback("spam", `ld:s:${leadId}:spam`),
      ],
      [Markup.button.callback("◀️ Меню лідів", "nav:leads")],
    ])
  }

  private async replyLeadCard(ctx: Context, scope: DataScope, id: number) {
    try {
      const row = await this.leads.findOneForScope(id, scope)
      const l = row as LeadListRow
      const lines = [
        `Лід #${l.id}`,
        `Статус: ${l.status}`,
        `Ім’я: ${l.fullName || "—"}`,
        `Email: ${l.email || "—"}`,
        `Тел: ${l.phone || "—"}`,
        `Домен: ${l.domain || "—"}`,
        l.display?.utmSummary ? `UTM: ${l.display.utmSummary}` : "",
        l.owner?.email ? `Баєр: ${l.owner.email}` : "",
      ].filter(Boolean)
      await ctx.reply(lines.join("\n"), this.leadDetailKeyboard(l.id))
    } catch {
      await ctx.reply("Лід не знайдено або немає доступу.")
    }
  }

  private async replyAdminUsersList(ctx: Context) {
    try {
      const rows = await this.usersService.findAll()
      const lines = rows.map((u) => {
        const ch =
          u.role === UserRole.BUYER ? ` ${this.channelLine(u)}` : ""
        return `#${u.id} ${u.email} [${u.role}]${ch}`
      })
      const btns = rows.slice(0, 10).map((u) => [
        Markup.button.callback(
          `#${u.id} ${u.email.slice(0, 22)}`,
          `au:v:${u.id}`,
        ),
      ])
      btns.push([
        Markup.button.callback("◀️ Головне меню", "nav:main"),
      ])
      await this.replyChunked(
        ctx,
        ["Користувачі (як у веб «Users»):", ...lines].join("\n"),
        3900,
        Markup.inlineKeyboard(btns),
      )
    } catch (e: any) {
      await ctx.reply(`Помилка: ${e?.message ?? e}`)
    }
  }

  private async replyAdminUserCard(ctx: Context, id: number) {
    try {
      const u = await this.usersService.findById(id)
      const pub = this.usersService.toPublic(u)
      const lines = [
        `#${pub.id} ${pub.email}`,
        `Роль: ${pub.role}`,
        pub.role === UserRole.BUYER ? this.channelLine(u) : "",
        `Telegram id: ${pub.telegramId || "—"}`,
        pub.role === UserRole.BUYER && pub.leadsApiKey
          ? `API key: ${pub.leadsApiKey.slice(0, 14)}…`
          : "",
      ].filter(Boolean) as string[]
      const kbRows: ReturnType<typeof Markup.button.callback>[][] = []
      if (pub.role === UserRole.BUYER) {
        kbRows.push([
          Markup.button.callback(
            `FB ${pub.buyerFbEnabled !== false ? "✓" : "✗"}`,
            `au:fb:${id}`,
          ),
          Markup.button.callback(
            `GA ${pub.buyerGoogleEnabled !== false ? "✓" : "✗"}`,
            `au:gg:${id}`,
          ),
          Markup.button.callback(
            `Інш ${pub.buyerNoSourceEnabled !== false ? "✓" : "✗"}`,
            `au:ns:${id}`,
          ),
        ])
      }
      kbRows.push([
        Markup.button.callback("Список", "au:list"),
        Markup.button.callback("Меню", "nav:main"),
      ])
      await ctx.reply(lines.join("\n"), Markup.inlineKeyboard(kbRows))
    } catch {
      await ctx.reply("Користувача не знайдено.")
    }
  }

  private async toggleUserBuyerChannel(
    ctx: Context,
    userId: number,
    which: "fb" | "gg" | "ns",
  ) {
    try {
      const u = await this.usersService.findById(userId)
      if (u.role !== UserRole.BUYER) {
        await ctx.reply("Канали можна змінювати лише для buyer.")
        await this.replyAdminUserCard(ctx, userId)
        return
      }
      if (which === "fb") {
        const next = !(u.buyerFbEnabled !== false)
        await this.usersService.update(userId, { buyerFbEnabled: next })
      } else if (which === "gg") {
        const next = !(u.buyerGoogleEnabled !== false)
        await this.usersService.update(userId, { buyerGoogleEnabled: next })
      } else {
        const next = !(u.buyerNoSourceEnabled !== false)
        await this.usersService.update(userId, { buyerNoSourceEnabled: next })
      }
      await ctx.reply("Збережено.")
      await this.replyAdminUserCard(ctx, userId)
    } catch (e: any) {
      const msg =
        e?.message ||
        (Array.isArray(e?.response?.message)
          ? e.response.message.join(", ")
          : e?.response?.message) ||
        String(e)
      await ctx.reply(`Помилка: ${msg}`)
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
      "/menu — головне меню (кнопки як у вебі; FB/GA зникнуть, якщо канал вимкнено для баєра)",
      "/stats — лічильники (у баєра — лише увімкнені канали + ліди)",
      "/pixels — FB пікселі (якщо дозволено)",
      "/google_streams — GA4 стріми (якщо дозволено)",
      "/fb_logs [N] — останні N FB логів + кнопки id → JSON",
      "/fb_log <id> — деталі одного FB логу",
      "/google_logs [N] — останні N MP логів + кнопки id",
      "/google_log <id> — деталі одного MP логу",
      "/leads [N] — останні ліди (N за замовч. 24); у меню — фільтр за трафіком (як у вебі)",
      "/leads_count — кількість лідів",
      "/lead <id> — картка ліда та зміна статусу (як Edit у вебі)",
      "/myid — ваш Telegram user id",
    ]
    if (scope.kind === "all") {
      base.push(
        "/users — список користувачів (адмін, як Users у вебі)",
        "/user <id> — картка + перемикачі FB / GA / «без джерела» (лише buyer)",
      )
    }
    base.push("/help — ця довідка")
    return [
      "Команди:",
      ...base.map((c) => `• ${c}`),
      "",
      "Обмеження баєра (FB, Google, «без джерела») такі самі, як у веб-кабінеті.",
    ].join("\n")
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
