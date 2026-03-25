import { NestFactory } from "@nestjs/core"
import { ValidationPipe, Logger } from "@nestjs/common"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { AppModule } from "./app.module"
import { join } from "path"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { IoAdapter } from "@nestjs/platform-socket.io"

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.useWebSocketAdapter(new IoAdapter(app))

  app.enableCors({
    origin: "*",
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
    credentials: true,
  })

  const publicRoot = join(__dirname, "..", "public")
  app.useStaticAssets(publicRoot, {
    setHeaders(res, filePath) {
      const normalized = filePath.replace(/\\/g, "/")
      if (normalized.endsWith("/index.html")) {
        res.setHeader("Cache-Control", "no-store")
      }
    },
  })

  // Global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  )

  const config = new DocumentBuilder()
    .setTitle("AMS API")
    .setDescription(
      "AMS — API: auth, користувачі, ліди, Facebook CAPI, Google GA4 Measurement Protocol, Telegram-бот для моніторингу"
    )
    .setVersion("1.0.0")
    .addTag("health", "Health checks and API information")
    .addTag("auth", "Authentication and authorization endpoints")
    .addTag("users", "User management operations")
    .addTag("leads", "Lead collection from landing pages")
    .addTag(
      "tracker-integration",
      "Опційно: постбеки Keitaro/Binom → зіставлення з лідом за clickId/subId",
    )
    .addTag("fb-capi", "Facebook Conversion API integration")
    .addTag("google-capi", "Google GA4 Measurement Protocol (server-side events)")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        name: "JWT",
        description: "Enter JWT token",
        in: "header",
      },
      "JWT-auth"
    )
    .build()

  const document = SwaggerModule.createDocument(app, config)
  SwaggerModule.setup("api", app, document)

  const port = process.env.PORT || 3000
  const host = process.env.HOST || `http://localhost`
  await app.listen(port)

  Logger.log(`🚀 AMS API is running on: ${host}:${port}`)
  Logger.log(`📚 Swagger Documentation: ${host}:${port}/api`)
  Logger.log(`🌐 FB admin (статичний): ${host}:${port}/fb-capi-admin.html або /index.html`)
  Logger.log(`🖥️  Vue-панель: ${host}:${port}/admin/index.html#/login`)
  Logger.log(`🔧 Vue dev (окремо): http://localhost:5173/admin/#/login`)
  Logger.log(`\n📦 Loaded Modules:`)
  Logger.log(`  ✓ Auth Module - JWT authentication`)
  Logger.log(`  ✓ Users Module - User CRUD operations`)
  Logger.log(`  ✓ Leads Module - Landing page lead collection`)
  Logger.log(`  ✓ FB-CAPI Module - Facebook Conversion API integration`)
  Logger.log(`  ✓ Google CAPI Module - GA4 Measurement Protocol`)
  Logger.log(`  ✓ Telegram Module - admin bot (optional)`)
}
bootstrap()
