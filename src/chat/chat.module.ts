import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { JwtModule } from "@nestjs/jwt"
import { ConfigModule, ConfigService } from "@nestjs/config"
import { ChatMessage } from "./entities/chat-message.entity"
import { ChatRoomState } from "./entities/chat-room-state.entity"
import { ChatService } from "./chat.service"
import { ChatGateway } from "./chat.gateway"
import { UsersModule } from "../users/users.module"

@Module({
  imports: [
    TypeOrmModule.forFeature([ChatMessage, ChatRoomState]),
    UsersModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get<string>("JWT_SECRET") ||
          "your-secret-key-change-in-production",
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [ChatService, ChatGateway],
  exports: [ChatService],
})
export class ChatModule {}
