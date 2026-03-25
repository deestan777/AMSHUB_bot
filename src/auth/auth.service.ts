import { Injectable, UnauthorizedException, ConflictException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User, UserRole } from "../users/entities/user.entity";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { TelegramAuthDto } from "./dto/telegram-auth.dto";
import * as bcrypt from "bcrypt";
import * as crypto from "crypto";
import {
  verifyTelegramLoginWidget,
  parseTelegramAdminIdsFromEnv,
  isTelegramAuthDateFresh,
} from "./telegram-widget.util";
import { UsersService } from "../users/users.service";

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  private authUserJson(user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatarUrl ?? null,
      telegramId: user.telegramId ?? undefined,
      buyerFbEnabled: user.buyerFbEnabled,
      buyerGoogleEnabled: user.buyerGoogleEnabled,
      buyerNoSourceEnabled: user.buyerNoSourceEnabled !== false,
    }
  }

  async generateTokens(user: User) {
    const payload = { 
      email: user.email, 
      sub: user.id, 
      role: user.role 
    };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    // Hash and save refresh token
    const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);
    await this.userRepository.update(user.id, { refreshToken: hashedRefreshToken });

    return { accessToken, refreshToken };
  }

  async register(registerDto: RegisterDto) {
    const { email, password, name, role } = registerDto;

    const existingUser = await this.userRepository.findOne({ where: { email } });
    if (existingUser) {
      throw new ConflictException("User with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = this.userRepository.create({
      username: email,
      email,
      password: hashedPassword,
      name,
      role: role || UserRole.BUYER,
    });

    await this.userRepository.save(user);

    const tokens = await this.generateTokens(user);

    return {
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      user: this.authUserJson(user),
    };
  }

  async loginWithTelegram(dto: TelegramAuthDto) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      throw new UnauthorizedException("TELEGRAM_BOT_TOKEN is not configured");
    }

    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(dto)) {
      if (v !== undefined && v !== null) {
        fields[k] = String(v);
      }
    }

    if (!verifyTelegramLoginWidget(fields, botToken)) {
      throw new UnauthorizedException("Invalid Telegram signature");
    }

    if (!isTelegramAuthDateFresh(dto.auth_date)) {
      throw new UnauthorizedException("Telegram auth data is too old");
    }

    const tgIdNum = parseInt(dto.id, 10);
    if (Number.isNaN(tgIdNum)) {
      throw new UnauthorizedException("Invalid Telegram user id");
    }

    const allowed = parseTelegramAdminIdsFromEnv();

    let user = await this.userRepository.findOne({
      where: { telegramId: dto.id },
    });

    if (user) {
      const name =
        [dto.first_name, dto.last_name].filter(Boolean).join(" ").trim() ||
        dto.username ||
        user.name;
      if (name && name !== user.name) {
        user.name = name;
        await this.userRepository.save(user);
      }
    } else if (allowed.includes(tgIdNum)) {
      const email = `tg_${dto.id}@telegram.local`;
      const randomPassword = await bcrypt.hash(
        crypto.randomBytes(32).toString("hex"),
        10,
      );
      const name =
        [dto.first_name, dto.last_name].filter(Boolean).join(" ").trim() ||
        dto.username ||
        "Telegram";
      user = this.userRepository.create({
        username: email,
        email,
        password: randomPassword,
        name,
        role: UserRole.ADMIN,
        telegramId: dto.id,
      });
      await this.userRepository.save(user);
    } else {
      throw new UnauthorizedException(
        "Telegram не прив’язано до акаунта. Увійдіть email/паролем; адміністратор може записати ваш Telegram id у профіль користувача.",
      );
    }

    const tokens = await this.generateTokens(user);

    return {
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      user: this.authUserJson(user),
    };
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const tokens = await this.generateTokens(user);

    return {
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      user: this.authUserJson(user),
    };
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken);
      const user = await this.userRepository.findOne({ where: { id: payload.sub } });

      if (!user || !user.refreshToken) {
        throw new UnauthorizedException("Invalid refresh token");
      }

      const isRefreshTokenValid = await bcrypt.compare(refreshToken, user.refreshToken);
      if (!isRefreshTokenValid) {
        throw new UnauthorizedException("Invalid refresh token");
      }

      const tokens = await this.generateTokens(user);

      return {
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      };
    } catch (error) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
  }

  async logout(userId: number) {
    await this.userRepository.update(userId, { refreshToken: null });
    return { message: "Logged out successfully" };
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userRepository.findOne({ where: { email } });
    if (user && (await bcrypt.compare(password, user.password))) {
      const { password, refreshToken, ...result } = user;
      return result;
    }
    return null;
  }

  async getUserById(id: number) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new UnauthorizedException("User not found");
    }
    const { password, refreshToken, ...result } = user;
    return result;
  }

  async touchLastSeen(userId: number): Promise<void> {
    try {
      await this.usersService.touchLastSeen(userId);
    } catch {
      /* ignore */
    }
  }
}
