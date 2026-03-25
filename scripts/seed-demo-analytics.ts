/**
 * Видаляє старі демо-дані (G-SEED-*, DEMO_* FB/GA) і створює:
 * — один FB pixel_id + ~26 логів; один GA stream + ~26 MP-логів
 * — 28 демо-лідів: 3 баєри з фіксованими x-api-key + ліди без owner (глобальний ключ)
 *   повний набір affc/vtc/subs/utm/geo/lang/landingURL у additionalData
 *
 * Запуск: npx ts-node -r dotenv/config scripts/seed-demo-analytics.ts
 * або:    npm run seed:demo
 */
import "reflect-metadata"
import * as path from "path"
import * as dotenv from "dotenv"
import { DataSource, Repository } from "typeorm"
import * as bcrypt from "bcrypt"
import { User, UserRole } from "../src/users/entities/user.entity"
import { FbPixel } from "../src/fb-capi/entities/fb-pixel.entity"
import { FbLog } from "../src/fb-capi/entities/fb-log.entity"
import { GoogleGaStream } from "../src/google-capi/entities/google-ga-stream.entity"
import { GoogleMpLog } from "../src/google-capi/entities/google-mp-log.entity"
import { Lead } from "../src/leads/entities/lead.entity"

dotenv.config({ path: path.join(__dirname, "../.env") })

/** Один «демо» pixel_id для всіх FB-подій */
const DEMO_FB_PIXEL_ID = "7123456789012345"
/** Маркер у access_token — за ним чистимо старі демо-пікселі */
const DEMO_FB_TOKEN_MARKER = "ams_demo_fb_not_for_production"

const DEMO_GA_MEASUREMENT_ID = "G-DEMO12ABCDE"
const DEMO_GA_SECRET_MARKER = "ams_demo_ga_secret_not_for_production"

const DEMO_BUYER_EMAIL = "demo-analytics@ams.local"
const DEMO_PASSWORD = "demo123456"

/** Фіксовані ключі для демо-баєрів (POST /leads, header x-api-key) */
const DEMO_ANALYTICS_LEADS_KEY = "ams_demo_analytics_main_xk"
const PACK_BUYERS: Array<{ email: string; name: string; leadsKey: string }> = [
  {
    email: "lead-pack-1@ams.demo",
    name: "Demo leads pack buyer 1",
    leadsKey: "ams_lead_pack_key_one_xx01",
  },
  {
    email: "lead-pack-2@ams.demo",
    name: "Demo leads pack buyer 2",
    leadsKey: "ams_lead_pack_key_two_xx02",
  },
  {
    email: "lead-pack-3@ams.demo",
    name: "Demo leads pack buyer 3",
    leadsKey: "ams_lead_pack_key_three_x03",
  },
]

const LEAD_EMAIL_DOMAIN = "seed.ams.demo"

const GEO_ROT = [
  {
    geo: "PL",
    phoneP: "+4850111",
    ipP: "185.22.11.",
    lang: "pl",
    landingLang: "pl",
  },
  {
    geo: "UA",
    phoneP: "+3806711",
    ipP: "178.150.12.",
    lang: "uk",
    landingLang: "uk",
  },
  {
    geo: "DE",
    phoneP: "+4917011",
    ipP: "88.152.10.",
    lang: "de",
    landingLang: "de",
  },
  {
    geo: "GB",
    phoneP: "+4479111",
    ipP: "81.2.12.",
    lang: "en",
    landingLang: "en-GB",
  },
  {
    geo: "US",
    phoneP: "+1202555",
    ipP: "104.28.1.",
    lang: "en",
    landingLang: "en-US",
  },
  {
    geo: "FR",
    phoneP: "+3361234",
    ipP: "90.12.3.",
    lang: "fr",
    landingLang: "fr",
  },
  {
    geo: "ES",
    phoneP: "+3461234",
    ipP: "88.15.6.",
    lang: "es",
    landingLang: "es",
  },
]

function ownerIdxForLeadSlot(i: number): number | null {
  const r = i % 4
  if (r === 3) {
    return null
  }
  return r
}

async function seedDemoLeads(
  ds: DataSource,
  userRepo: Repository<User>,
  leadRepo: Repository<Lead>,
) {
  await leadRepo
    .createQueryBuilder()
    .delete()
    .where("email LIKE :p", { p: `%@${LEAD_EMAIL_DOMAIN}` })
    .execute()
  console.log(`Видалено старі демо-ліди (*@${LEAD_EMAIL_DOMAIN})`)

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const packUsers: { id: number; email: string }[] = []

  for (const b of PACK_BUYERS) {
    let u = await userRepo.findOne({ where: { email: b.email } })
    if (!u) {
      u = userRepo.create({
        username: b.email,
        email: b.email,
        password: hash,
        name: b.name,
        role: UserRole.BUYER,
        telegramId: null,
        leadsApiKey: b.leadsKey,
      })
      u = await userRepo.save(u)
      console.log("Створено баєра для лідів:", b.email, "id=", u.id)
    } else {
      await userRepo.update({ id: u.id }, { leadsApiKey: b.leadsKey })
      u = (await userRepo.findOne({ where: { id: u.id } }))!
      console.log("Оновлено ключ баєра:", b.email, "id=", u.id)
    }
    packUsers.push({ id: u.id, email: b.email })
  }

  const firstNames = [
    "Jan",
    "Olena",
    "Hans",
    "James",
    "Maria",
    "Carlos",
    "Sophie",
    "Tom",
  ]
  const lastNames = [
    "Kowalski",
    "Shevchenko",
    "Müller",
    "Smith",
    "García",
    "Nowak",
    "Brown",
    "Wilson",
  ]

  for (let i = 0; i < 28; i++) {
    const slot = i + 1
    const g = GEO_ROT[i % GEO_ROT.length]
    const oi = ownerIdxForLeadSlot(i)
    const ownerId =
      oi === null ? null : packUsers[oi]?.id ?? packUsers[0]?.id ?? null
    const fn = firstNames[i % firstNames.length]
    const ln = lastNames[i % lastNames.length]
    const email = `lead_slot_${String(slot).padStart(2, "0")}@${LEAD_EMAIL_DOMAIN}`
    const phone = `${g.phoneP}${String(1000 + i).slice(-4)}`
    const ip = `${g.ipP}${10 + (i % 200)}`
    const domain = `lp-${g.geo.toLowerCase()}-pack.example`
    const landingURL = `https://${domain}/register?utm=slot${slot}`

    const additionalData: Record<string, unknown> = {
      seedTag: "ams_demo_leads_pack",
      affc: `aff_${["fb", "google", "tiktok", "native"][i % 4]}`,
      vtc: `vtc_${slot % 5}`,
      subId: `sid_main_${slot}`,
      funnel: ["reg", "quiz", "checkout", "thankyou"][i % 4],
      lang: g.lang,
      landingLang: g.landingLang,
      landingURL,
      geo: g.geo,
      ipFromBody: ip,
      subId_a: `a_${slot}`,
      subId_b: `b_${slot % 7}`,
      subId_c: `c_trk_${i % 3}`,
      subId_d: `d_creo_${(i % 9) + 1}`,
      subId_e: `e_pl_${g.geo}`,
      subId_f: `f_wl_${i % 2}`,
      utmId: `utm_id_${slot}`,
      utmSource: ["facebook", "google", "tiktok", "bing"][i % 4],
      utmCampaign: `camp_${g.geo}_${["summer", "winter", "promo"][i % 3]}`,
      utmMedium: ["cpc", "cpm", "social", "email"][i % 4],
      fbPixelHint: `px_hint_${slot % 6}`,
      device: ["mobile", "desktop", "tablet"][i % 3],
      userAgent: `DemoUA/${slot} (KHTML, like Gecko) Chrome/120.0`,
      country: g.geo,
      clickId: `fbc_demo_pack_${slot}`,
    }

    const hoursAgo = 2 + i * 2

    const row = leadRepo.create({
      fullName: `${fn} ${ln}`,
      email,
      phone,
      ipAddress: ip,
      domain,
      additionalData,
      owner: ownerId != null ? ({ id: ownerId } as User) : null,
    })
    const saved = await leadRepo.save(row)
    await ds.query(
      `UPDATE leads SET "createdAt" = NOW() - $1::interval WHERE id = $2`,
      [`${hoursAgo} hours`, saved.id],
    )
  }

  console.log(
    "Додано 28 демо-лідів (7 без owner, по 7 на кожного з 3 pack-баєрів). Ключі:",
    PACK_BUYERS.map((b) => `${b.email} → ${b.leadsKey}`).join("; "),
  )
}

type FbRow = {
  event_name: string
  click_id: string | null
  hours_ago: number
}

type GaRow = {
  event_name: string
  client_id: string
  hours_ago: number
}

function buildFbRows(): FbRow[] {
  const rows: FbRow[] = []
  let h = 72
  for (let i = 0; i < 7; i++) {
    rows.push({
      event_name: "PageView",
      click_id: `fbc_demo_click_${String(i + 1).padStart(2, "0")}`,
      hours_ago: h--,
    })
  }
  for (let i = 0; i < 6; i++) {
    rows.push({
      event_name: "Lead",
      click_id: i % 2 === 0 ? `fbc_demo_lead_${i + 1}` : null,
      hours_ago: h--,
    })
  }
  for (let i = 0; i < 6; i++) {
    rows.push({
      event_name: "Purchase",
      click_id: `fbc_demo_dep_${i + 1}`,
      hours_ago: h--,
    })
  }
  for (let i = 0; i < 4; i++) {
    rows.push({ event_name: "dep", click_id: `fbc_demo_dep_raw_${i + 1}`, hours_ago: h-- })
  }
  for (let i = 0; i < 3; i++) {
    rows.push({
      event_name: "redep",
      click_id: `fbc_demo_redep_${i + 1}`,
      hours_ago: h--,
    })
  }
  return rows
}

function buildGaRows(): GaRow[] {
  const funnelClient = "demo_ga_client_same_id_001"
  const rows: GaRow[] = []
  let h = 72
  for (let i = 0; i < 7; i++) {
    rows.push({
      event_name: "page_view",
      client_id: `${funnelClient}_pv${i + 1}`,
      hours_ago: h--,
    })
  }
  for (let i = 0; i < 6; i++) {
    rows.push({
      event_name: "generate_lead",
      client_id: funnelClient,
      hours_ago: h--,
    })
  }
  for (let i = 0; i < 6; i++) {
    rows.push({
      event_name: "purchase",
      client_id: funnelClient,
      hours_ago: h--,
    })
  }
  for (let i = 0; i < 4; i++) {
    rows.push({ event_name: "dep", client_id: funnelClient, hours_ago: h-- })
  }
  for (let i = 0; i < 3; i++) {
    rows.push({ event_name: "redep", client_id: funnelClient, hours_ago: h-- })
  }
  return rows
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
    entities: [User, FbPixel, FbLog, GoogleGaStream, GoogleMpLog, Lead],
    synchronize: false,
    logging: false,
  })

  await ds.initialize()
  console.log("PostgreSQL: OK")

  const userRepo = ds.getRepository(User)
  const pixelRepo = ds.getRepository(FbPixel)
  const logRepo = ds.getRepository(FbLog)
  const streamRepo = ds.getRepository(GoogleGaStream)
  const mpLogRepo = ds.getRepository(GoogleMpLog)
  const leadRepo = ds.getRepository(Lead)

  // --- Видалення старих демо (Google G-SEED-* з попереднього скрипта) ---
  await mpLogRepo
    .createQueryBuilder()
    .delete()
    .where("measurement_id LIKE :p", { p: "G-SEED-%" })
    .execute()
  await streamRepo
    .createQueryBuilder()
    .delete()
    .where("measurement_id LIKE :p", { p: "G-SEED-%" })
    .execute()
  console.log("Видалено старі GA стріми/логи G-SEED-*")

  // --- Видалення демо FB за pixel_id / маркером токена ---
  await logRepo
    .createQueryBuilder()
    .delete()
    .where("pixel_id = :pid", { pid: DEMO_FB_PIXEL_ID })
    .execute()
  await pixelRepo
    .createQueryBuilder()
    .delete()
    .where("pixel_id = :pid", { pid: DEMO_FB_PIXEL_ID })
    .execute()
  await logRepo
    .createQueryBuilder()
    .delete()
    .where(
      "pixel_id IN (SELECT pixel_id FROM fb_pixels WHERE access_token LIKE :m)",
      { m: `%${DEMO_FB_TOKEN_MARKER}%` },
    )
    .execute()
  await pixelRepo
    .createQueryBuilder()
    .delete()
    .where("access_token LIKE :m", { m: `%${DEMO_FB_TOKEN_MARKER}%` })
    .execute()
  console.log("Видалено демо FB-пікселі та логи (DEMO pixel / маркер токена)")

  // --- Видалення демо GA за measurement_id / секретом ---
  await mpLogRepo
    .createQueryBuilder()
    .delete()
    .where("measurement_id = :mid", { mid: DEMO_GA_MEASUREMENT_ID })
    .execute()
  await streamRepo
    .createQueryBuilder()
    .delete()
    .where("measurement_id = :mid", { mid: DEMO_GA_MEASUREMENT_ID })
    .execute()
  await mpLogRepo
    .createQueryBuilder()
    .delete()
    .where(
      "measurement_id IN (SELECT measurement_id FROM google_ga_streams WHERE api_secret LIKE :m)",
      { m: `%${DEMO_GA_SECRET_MARKER}%` },
    )
    .execute()
  await streamRepo
    .createQueryBuilder()
    .delete()
    .where("api_secret LIKE :m", { m: `%${DEMO_GA_SECRET_MARKER}%` })
    .execute()
  console.log("Видалено демо GA стріми/логи (G-DEMO* / маркер секрету)")

  let buyer = await userRepo.findOne({ where: { email: DEMO_BUYER_EMAIL } })
  if (!buyer) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10)
    buyer = userRepo.create({
      username: DEMO_BUYER_EMAIL,
      email: DEMO_BUYER_EMAIL,
      password: hash,
      name: "Demo analytics buyer",
      role: UserRole.BUYER,
      telegramId: null,
    })
    buyer = await userRepo.save(buyer)
    console.log("Створено баєра:", DEMO_BUYER_EMAIL, "id=", buyer.id)
  } else {
    console.log("Баєр вже є:", DEMO_BUYER_EMAIL, "id=", buyer.id)
  }

  await userRepo.update(
    { id: buyer.id },
    { leadsApiKey: DEMO_ANALYTICS_LEADS_KEY },
  )
  console.log("Ключ лідів для", DEMO_BUYER_EMAIL, "→", DEMO_ANALYTICS_LEADS_KEY)

  const ownerId = buyer.id

  const pixel = pixelRepo.create({
    pixel_id: DEMO_FB_PIXEL_ID,
    access_token: `${DEMO_FB_TOKEN_MARKER}_v1`,
    ownerId,
  })
  await pixelRepo.save(pixel)
  console.log("FB pixel:", DEMO_FB_PIXEL_ID, "owner_id=", ownerId)

  const stream = streamRepo.create({
    measurement_id: DEMO_GA_MEASUREMENT_ID,
    api_secret: `${DEMO_GA_SECRET_MARKER}_v1`,
    label: "Демо: один стрім — кліки, ліди, депи, редепи",
    ownerId,
  })
  await streamRepo.save(stream)
  console.log("GA stream:", DEMO_GA_MEASUREMENT_ID, "owner_id=", ownerId)

  const fbRows = buildFbRows()
  for (const r of fbRows) {
    const requestBody = {
      pixel_id: DEMO_FB_PIXEL_ID,
      event_name: r.event_name,
      click_id: r.click_id,
      source_url: "https://demo-landing.ams.example/register",
      user_data: { em: "demo@example.com", ph: "+380501112233" },
      custom_data: {
        currency: "USD",
        value: r.event_name === "redep" ? 50 : r.event_name === "dep" ? 100 : 25,
      },
    }
    const fbRequest = { data: [{ event_name: r.event_name }], access_token: "[demo]" }
    const fbResponse = { demo: true, events_received: 1 }

    await ds.query(
      `INSERT INTO fb_logs (click_id, pixel_id, event_name, source_url, request_body, fb_request_body, fb_response_body, owner_id, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, NOW() - ($9 * INTERVAL '1 hour'))`,
      [
        r.click_id,
        DEMO_FB_PIXEL_ID,
        r.event_name,
        "https://demo-landing.ams.example/step",
        JSON.stringify(requestBody),
        JSON.stringify(fbRequest),
        JSON.stringify(fbResponse),
        ownerId,
        r.hours_ago,
      ],
    )
  }
  console.log(`Додано ${fbRows.length} записів у fb_logs (pixel_id=${DEMO_FB_PIXEL_ID})`)

  const gaRows = buildGaRows()
  for (const r of gaRows) {
    const requestBody = {
      client_id: r.client_id,
      events: [
        {
          name: r.event_name,
          params: {
            engagement_time_msec: 100,
            currency: "USD",
            value: r.event_name === "redep" ? 50 : r.event_name === "dep" ? 100 : 30,
          },
        },
      ],
    }
    await ds.query(
      `INSERT INTO google_mp_logs (measurement_id, event_name, client_id, user_id, request_body, response_status, response_body, ok, owner_id, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, NOW() - ($10 * INTERVAL '1 hour'))`,
      [
        DEMO_GA_MEASUREMENT_ID,
        r.event_name,
        r.client_id,
        null,
        JSON.stringify(requestBody),
        204,
        "",
        true,
        ownerId,
        r.hours_ago,
      ],
    )
  }
  console.log(
    `Додано ${gaRows.length} записів у google_mp_logs (measurement_id=${DEMO_GA_MEASUREMENT_ID})`,
  )

  await seedDemoLeads(ds, userRepo, leadRepo)

  await ds.destroy()
  console.log("Готово. Логін:", DEMO_BUYER_EMAIL, "/", DEMO_PASSWORD)
  console.log(
    "Ключі pack-баєрів див. лог вище; ліди без owner — через глобальний LEADS_API_KEY у .env",
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
