import { Controller, Get, Param, ParseIntPipe, UseGuards } from "@nestjs/common"
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger"
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard"
import { UsersService } from "../users/users.service"
import { ChatService } from "../chat/chat.service"

@ApiTags("profiles")
@Controller("profiles")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PublicProfilesController {
  constructor(
    private readonly usersService: UsersService,
    private readonly chatService: ChatService,
  ) {}

  @Get(":id")
  @ApiOperation({ summary: "Публічна картка користувача + останні повідомлення в чаті" })
  async getCard(@Param("id", ParseIntPipe) id: number) {
    const profile = await this.usersService.getPublicCard(id)
    const recentChatMessages = await this.chatService.findRecentByUserId(id, 20)
    return { ...profile, recentChatMessages }
  }
}
