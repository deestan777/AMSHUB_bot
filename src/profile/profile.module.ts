import { Module } from "@nestjs/common"
import { UsersModule } from "../users/users.module"
import { ChatModule } from "../chat/chat.module"
import { ProfileController } from "./profile.controller"
import { PublicProfilesController } from "./public-profiles.controller"

@Module({
  imports: [UsersModule, ChatModule],
  controllers: [ProfileController, PublicProfilesController],
})
export class ProfileModule {}
