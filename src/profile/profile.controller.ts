import {
  BadRequestException,
  Body,
  Controller,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common"
import { UserRole } from "../users/entities/user.entity"
import { FileInterceptor } from "@nestjs/platform-express"
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger"
import { diskStorage } from "multer"
import { existsSync, mkdirSync } from "fs"
import { extname, join } from "path"
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard"
import { UsersService } from "../users/users.service"
import { UpdateMeDto } from "./dto/update-me.dto"

const uploadDir = join(process.cwd(), "public", "uploads", "avatars")

function ensureUploadDir() {
  if (!existsSync(uploadDir)) {
    mkdirSync(uploadDir, { recursive: true })
  }
}

@ApiTags("profile")
@Controller("me")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProfileController {
  constructor(private readonly usersService: UsersService) {}

  @Patch()
  @ApiOperation({ summary: "Оновити власний профіль (ім’я, email, пароль)" })
  async update(@Req() req: { user: { userId: number } }, @Body() dto: UpdateMeDto) {
    return this.usersService.updateSelf(req.user.userId, dto)
  }

  @Post("regenerate-leads-key")
  @ApiOperation({ summary: "Новий x-api-key для POST /leads (лише buyer)" })
  async regenerateLeadsKey(@Req() req: { user: { userId: number } }) {
    const u = await this.usersService.findById(req.user.userId)
    if (u.role !== UserRole.BUYER) {
      throw new BadRequestException("Доступно лише для баєра")
    }
    return this.usersService.regenerateLeadsApiKey(req.user.userId)
  }

  @Post("avatar")
  @ApiOperation({ summary: "Завантажити аватар (JPEG/PNG/GIF/WebP, до 2 МБ)" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
      required: ["file"],
    },
  })
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 2 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.mimetype)) {
          cb(new BadRequestException("Дозволені лише зображення (jpeg, png, gif, webp)"), false)
          return
        }
        cb(null, true)
      },
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          ensureUploadDir()
          cb(null, uploadDir)
        },
        filename: (req, file, cb) => {
          const uid =
            (req as { user?: { userId?: number } }).user?.userId ?? 0
          const ext = extname(file.originalname).toLowerCase()
          const safe =
            ext && /^\.(jpe?g|png|gif|webp)$/i.test(ext) ? ext : ".jpg"
          cb(null, `${uid}-${Date.now()}${safe}`)
        },
      }),
    }),
  )
  async uploadAvatar(
    @Req() req: { user: { userId: number } },
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.filename) {
      throw new BadRequestException("Файл не отримано")
    }
    const publicPath = `/uploads/avatars/${file.filename}`
    const user = await this.usersService.setAvatarUrl(req.user.userId, publicPath)
    return { avatarUrl: publicPath, user }
  }
}
