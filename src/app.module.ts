import { Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"
import { TypeOrmModule } from "@nestjs/typeorm"
import { AppController } from "./app.controller"
import { AppService } from "./app.service"
import { UserModule } from "./user/user.module"
import { AuthModule } from "./auth/auth.module"
import { LeadsModule } from "./leads/leads.module"
import { FbCapiModule } from "./fb-capi/fb-capi.module"

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    TypeOrmModule.forRoot({
      type: "postgres",
      host: process.env.DB_HOST,
      port: 5432,
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      entities: [__dirname + "/**/*.entity{.ts,.js}"],
      synchronize: process.env.NODE_ENV === "development",
      logging: process.env.NODE_ENV === "development",
    }),
    UserModule,
    AuthModule,
    LeadsModule,
    FbCapiModule, // New Facebook CAPI module with full functionality
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
