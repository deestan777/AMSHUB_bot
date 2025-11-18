import { NestFactory } from "@nestjs/core"
import { ValidationPipe, Logger } from "@nestjs/common"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { AppModule } from "./app.module"
import { join } from "path"
import type { NestExpressApplication } from "@nestjs/platform-express"

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)

  app.enableCors({
    origin: "*",
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
    credentials: true,
  })

  app.useStaticAssets(join(__dirname, "..", "public"))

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
      "AMS (Advertising Management System) - Backend API with Authentication, User Management, Lead Collection, and Facebook CAPI Integration"
    )
    .setVersion("1.0.0")
    .addTag("health", "Health checks and API information")
    .addTag("auth", "Authentication and authorization endpoints")
    .addTag("users", "User management operations")
    .addTag("leads", "Lead collection from landing pages")
    .addTag("fb-capi", "Facebook Conversion API integration")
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
  Logger.log(`🌐 Admin Panel: ${host}:${port}/fb-capi-admin.html`)
  Logger.log(`📋 Example Form: ${host}:${port}/example-form.html`)
  Logger.log(`\n📦 Loaded Modules:`)
  Logger.log(`  ✓ Auth Module - JWT authentication`)
  Logger.log(`  ✓ Users Module - User CRUD operations`)
  Logger.log(`  ✓ Leads Module - Landing page lead collection`)
  Logger.log(`  ✓ FB-CAPI Module - Facebook Conversion API integration`)
}
bootstrap()
