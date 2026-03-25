import { Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"
import { TypeOrmModule } from "@nestjs/typeorm"
import { ThrottlerModule } from "@nestjs/throttler"
import { AppController } from "./app.controller"
import { AppService } from "./app.service"
import { UsersModule } from "./users/users.module"
import { AuthModule } from "./auth/auth.module"
import { LeadsModule } from "./leads/leads.module"
import { FbCapiModule } from "./fb-capi/fb-capi.module"
import { GoogleCapiModule } from "./google-capi/google-capi.module"
import { TelegramModule } from "./telegram/telegram.module"
import { StatsModule } from "./stats/stats.module"
import { ProfileModule } from "./profile/profile.module"
import { ChatModule } from "./chat/chat.module"

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: "default", ttl: 60000, limit: 200 }],
    }),
    TypeOrmModule.forRoot({
      type: "postgres",
      host: process.env.DB_HOST,
      ...(process.env.DB_HOST?.startsWith("/")
        ? {}
        : { port: parseInt(process.env.DB_PORT || "5432", 10) }),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD?.trim()
        ? process.env.DB_PASSWORD
        : undefined,
      database: process.env.DB_NAME,
      entities: [__dirname + "/**/*.entity{.ts,.js}"],
      synchronize: process.env.NODE_ENV === "development",
      logging: process.env.NODE_ENV === "development",
    }),
    UsersModule,
    AuthModule,
    LeadsModule,
    FbCapiModule,
    GoogleCapiModule,
    TelegramModule,
    StatsModule,
    ProfileModule,
    ChatModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
