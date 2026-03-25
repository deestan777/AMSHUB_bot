import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { LeadsService } from "./leads.service"
import { LeadsController } from "./leads.controller"
import { TrackerPostbackController } from "./tracker-postback.controller"
import { Lead } from "./entities/lead.entity"
import { AuthModule } from "../auth/auth.module"
import { UsersModule } from "../users/users.module"

@Module({
  imports: [TypeOrmModule.forFeature([Lead]), AuthModule, UsersModule],
  controllers: [LeadsController, TrackerPostbackController],
  providers: [LeadsService],
  exports: [LeadsService],
})
export class LeadsModule {}
