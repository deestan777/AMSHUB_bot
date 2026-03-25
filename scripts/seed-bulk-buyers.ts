/**
 * 10 тестових баєрів: 5 — лише FB (піксель + логи), 5 — лише GA (стрім + MP-логи).
 * Для кожного: 50–100 подій «воронки» (PageView/page_view + Lead + інші), 10–15 dep/redeposit.
 *
 * Email: bulk-fb-{1..5}@ams.bulk.demo, bulk-ga-{1..5}@ams.bulk.demo
 * Пароль усіх: bulk123456
 * Повторний запуск видаляє попередніх bulk-* баєрів і їхні пікселі/стрім/логи.
 *
 * Запуск: npx ts-node -r dotenv/config scripts/seed-bulk-buyers.ts
 * або:    npm run seed:bulk-buyers
 */
import "reflect-metadata"
import * as path from "path"
import * as dotenv from "dotenv"
import { DataSource, In } from "typeorm"
import * as bcrypt from "bcrypt"
import { User, UserRole } from "../src/users/entities/user.entity"
import { FbPixel } from "../src/fb-capi/entities/fb-pixel.entity"
import { FbLog } from "../src/fb-capi/entities/fb-log.entity"
import { GoogleGaStream } from "../src/google-capi/entities/google-ga-stream.entity"
import { GoogleMpLog } from "../src/google-capi/entities/google-mp-log.entity"

dotenv.config({ path: path.join(__dirname, "../.env") })

const BULK_DOMAIN = "ams.bulk.demo"
const BULK_PASSWORD = "bulk123456"
const MARKER_FB = "ams_bulk_seed_fb"
const MARKER_GA = "ams_bulk_seed_ga"

const FB_FUNNEL_EVENTS = [
  "PageView",
  "PageView",
  "Lead",
  "ViewContent",
  "CompleteRegistration",
  "Subscribe",
]
const GA_FUNNEL_EVENTS = [
  "page_view",
  "page_view",
  "generate_lead",
  "view_item",
  "sign_up",
  "select_promotion",
]

function hoursStagger(i: number, total: number, maxHours = 336): number {
  if (total <= 1) return (i * 3) % maxHours
  return Math.round((i / (total - 1)) * maxHours) + (i % 5)
}

async function cleanupBulk(ds: DataSource) {
  const userRepo = ds.getRepository(User)
  const bulkIds = (
    await ds.query(
      `SELECT id FROM users WHERE email LIKE $1`,
      [`%@${BULK_DOMAIN}`],
    )
  ).map((r: { id: number }) => r.id) as number[]

  if (!bulkIds.length) {
    console.log("Попередні bulk-баєри не знайдені, cleanup пропущено.")
    return
  }

  await ds
    .createQueryBuilder()
    .delete()
    .from(FbLog)
    .where("owner_id IN (:...ids)", { ids: bulkIds })
    .execute()
  await ds
    .createQueryBuilder()
    .delete()
    .from(FbPixel)
    .where("owner_id IN (:...ids)", { ids: bulkIds })
    .execute()
  await ds
    .createQueryBuilder()
    .delete()
    .from(GoogleMpLog)
    .where("owner_id IN (:...ids)", { ids: bulkIds })
    .execute()
  await ds
    .createQueryBuilder()
    .delete()
    .from(GoogleGaStream)
    .where("owner_id IN (:...ids)", { ids: bulkIds })
    .execute()

  await userRepo.delete({ id: In(bulkIds) })
  console.log(`Видалено ${bulkIds.length} bulk-баєрів і повʼязані FB/GA записи.`)
}

async function insertFbLog(
  ds: DataSource,
  params: {
    ownerId: number
    pixelId: string
    eventName: string
    clickId: string | null
    hoursAgo: number
  },
) {
  const requestBody = {
    pixel_id: params.pixelId,
    event_name: params.eventName,
    click_id: params.clickId,
    source_url: "https://bulk-seed.ams.example/funnel",
    user_data: { em: `u${params.ownerId}@seed.local` },
    custom_data: { currency: "USD", value: 25 },
  }
  const fbRequest = { data: [{ event_name: params.eventName }], access_token: "[bulk-seed]" }
  const fbResponse = { demo_bulk: true, events_received: 1 }

  await ds.query(
    `INSERT INTO fb_logs (click_id, pixel_id, event_name, source_url, request_body, fb_request_body, fb_response_body, owner_id, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, NOW() - ($9 * INTERVAL '1 hour'))`,
    [
      params.clickId,
      params.pixelId,
      params.eventName,
      "https://bulk-seed.ams.example/step",
      JSON.stringify(requestBody),
      JSON.stringify(fbRequest),
      JSON.stringify(fbResponse),
      params.ownerId,
      params.hoursAgo,
    ],
  )
}

async function insertGaLog(
  ds: DataSource,
  params: {
    ownerId: number
    measurementId: string
    eventName: string
    clientId: string
    hoursAgo: number
  },
) {
  const requestBody = {
    client_id: params.clientId,
    events: [
      {
        name: params.eventName,
        params: { engagement_time_msec: 100, currency: "USD", value: 30 },
      },
    ],
  }
  await ds.query(
    `INSERT INTO google_mp_logs (measurement_id, event_name, client_id, user_id, request_body, response_status, response_body, ok, owner_id, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, NOW() - ($10 * INTERVAL '1 hour'))`,
    [
      params.measurementId,
      params.eventName,
      params.clientId,
      null,
      JSON.stringify(requestBody),
      204,
      "",
      true,
      params.ownerId,
      params.hoursAgo,
    ],
  )
}

async function main() {
  const host = process.env.DB_HOST
  if (!host) {
    console.error("DB_HOST не задано в .env")
    process.exit(1)
  }

  const ds = new DataSource({
    type: "postgres",
    host,
    ...(host.startsWith("/")
      ? {}
      : { port: parseInt(process.env.DB_PORT || "5432", 10) }),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD?.trim()
      ? process.env.DB_PASSWORD
      : undefined,
    database: process.env.DB_NAME,
    entities: [User, FbPixel, FbLog, GoogleGaStream, GoogleMpLog],
    synchronize: false,
    logging: false,
  })

  await ds.initialize()
  console.log("PostgreSQL: OK")

  await cleanupBulk(ds)

  const userRepo = ds.getRepository(User)
  const pixelRepo = ds.getRepository(FbPixel)
  const streamRepo = ds.getRepository(GoogleGaStream)
  const hash = await bcrypt.hash(BULK_PASSWORD, 10)

  type Created = { id: number; email: string; kind: "fb" | "ga"; slot: number }
  const buyers: Created[] = []

  for (let slot = 1; slot <= 5; slot++) {
    const email = `bulk-fb-${slot}@${BULK_DOMAIN}`
    const u = userRepo.create({
      username: email,
      email,
      password: hash,
      name: `Bulk seed FB buyer ${slot}`,
      role: UserRole.BUYER,
      telegramId: null,
      leadsApiKey: `ams_bulk_xk_fb_${String(slot).padStart(2, "0")}`,
    })
    const saved = await userRepo.save(u)
    buyers.push({ id: saved.id, email, kind: "fb", slot })
    console.log("Створено FB баєра:", email, "id=", saved.id)
  }

  for (let slot = 1; slot <= 5; slot++) {
    const email = `bulk-ga-${slot}@${BULK_DOMAIN}`
    const u = userRepo.create({
      username: email,
      email,
      password: hash,
      name: `Bulk seed GA buyer ${slot}`,
      role: UserRole.BUYER,
      telegramId: null,
      leadsApiKey: `ams_bulk_xk_ga_${String(slot).padStart(2, "0")}`,
    })
    const saved = await userRepo.save(u)
    buyers.push({ id: saved.id, email, kind: "ga", slot })
    console.log("Створено GA баєра:", email, "id=", saved.id)
  }

  let totalFb = 0
  let totalGa = 0

  for (const b of buyers) {
    if (b.kind === "fb") {
      const pixelId = `9${String(100 + b.slot).padStart(3, "0")}456789012345`
      const pixel = pixelRepo.create({
        pixel_id: pixelId,
        access_token: `${MARKER_FB}_slot${b.slot}_${Math.random().toString(36).slice(2, 10)}`,
        ownerId: b.id,
      })
      await pixelRepo.save(pixel)

      const funnelTotal = 50 + ((b.slot * 19 + 31) % 51)
      const depTotal = 10 + ((b.slot * 7) % 6)

      const funnelRows: Array<{ name: string; dep: boolean }> = []
      for (let i = 0; i < funnelTotal; i++) {
        const name = FB_FUNNEL_EVENTS[i % FB_FUNNEL_EVENTS.length]
        funnelRows.push({ name, dep: false })
      }

      const depNames: string[] = []
      for (let i = 0; i < depTotal; i++) {
        const cycle = i % 4
        if (cycle === 0 || cycle === 1) {
          depNames.push("dep")
        } else if (cycle === 2) {
          depNames.push("deposit")
        } else {
          depNames.push("redeposit")
        }
      }

      const allEvents = [
        ...funnelRows,
        ...depNames.map((name) => ({ name, dep: true })),
      ]
      const totalE = allEvents.length
      const hBase = 400 + b.slot * 24
      for (let idx = 0; idx < allEvents.length; idx++) {
        const ev = allEvents[idx]
        const hoursAgo = hBase - hoursStagger(idx, totalE, 560)
        const clickId = `bulk_fb_${b.slot}_${idx + 1}_${ev.name.replace(/[^a-z0-9]/gi, "").slice(0, 8)}`
        await insertFbLog(ds, {
          ownerId: b.id,
          pixelId,
          eventName: ev.name,
          clickId,
          hoursAgo,
        })
        totalFb++
      }
      console.log(
        `  FB buyer ${b.slot}: pixel ${pixelId}, funnel=${funnelTotal}, dep-like=${depTotal}, logs=${totalE}`,
      )
    } else {
      const measurementId = `G-BULKGA${String(b.slot).padStart(2, "0")}Z`
      const stream = streamRepo.create({
        measurement_id: measurementId,
        api_secret: `${MARKER_GA}_slot${b.slot}_${Math.random().toString(36).slice(2, 12)}`,
        label: `Bulk seed stream GA ${b.slot}`,
        ownerId: b.id,
      })
      await streamRepo.save(stream)

      const funnelTotal = 50 + ((b.slot * 23 + 17) % 51)
      const depTotal = 10 + ((b.slot * 5 + 3) % 6)

      const events: string[] = []
      for (let i = 0; i < funnelTotal; i++) {
        events.push(GA_FUNNEL_EVENTS[i % GA_FUNNEL_EVENTS.length])
      }

      const depNames: string[] = []
      for (let i = 0; i < depTotal; i++) {
        const cycle = i % 4
        if (cycle <= 1) depNames.push("dep")
        else if (cycle === 2) depNames.push("deposit")
        else depNames.push("redeposit")
      }

      const clientBase = `bulk_ga_cli_${b.slot}`
      let idx = 0
      const allNames = [...events, ...depNames]
      const totalE = allNames.length
      let hBase = 420 + b.slot * 15

      for (const name of allNames) {
        const hoursAgo = hBase - hoursStagger(idx, totalE, 480)
        idx++
        const clientId = `${clientBase}_${idx}`
        await insertGaLog(ds, {
          ownerId: b.id,
          measurementId,
          eventName: name,
          clientId,
          hoursAgo,
        })
        totalGa++
      }
      console.log(
        `  GA buyer ${b.slot}: ${measurementId}, funnel=${funnelTotal}, dep-like=${depTotal}, logs=${totalE}`,
      )
    }
  }

  await ds.destroy()
  console.log("\nГотово.")
  console.log("Усього вставлено fb_logs:", totalFb, "google_mp_logs:", totalGa)
  console.log("Пароль для всіх bulk-баєрів:", BULK_PASSWORD)
  console.log("\nFB (5) — email → x-api-key:")
  for (let s = 1; s <= 5; s++) {
    console.log(
      `  bulk-fb-${s}@${BULK_DOMAIN} → ams_bulk_xk_fb_${String(s).padStart(2, "0")}`,
    )
  }
  console.log("GA (5) — email → x-api-key:")
  for (let s = 1; s <= 5; s++) {
    console.log(
      `  bulk-ga-${s}@${BULK_DOMAIN} → ams_bulk_xk_ga_${String(s).padStart(2, "0")}`,
    )
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
