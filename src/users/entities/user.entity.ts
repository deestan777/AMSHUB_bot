import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum UserRole {
  ADMIN = 'admin',
  BUYER = 'buyer',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  username: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({ nullable: true })
  name: string;

  @Column({ name: "profile_first_name", type: "varchar", length: 100, nullable: true })
  profileFirstName: string | null;

  @Column({ name: "profile_last_name", type: "varchar", length: 100, nullable: true })
  profileLastName: string | null;

  /** Публічний @username Telegram (без @) */
  @Column({ name: "telegram_username", type: "varchar", length: 64, nullable: true })
  telegramUsername: string | null;

  @Column({ type: "text", nullable: true })
  bio: string | null;

  @Column({ name: "contact_phone", type: "varchar", length: 40, nullable: true })
  contactPhone: string | null;

  /** Вільний текст: джерела трафіку тощо */
  @Column({ name: "traffic_sources", type: "text", nullable: true })
  trafficSources: string | null;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date | null;

  /** Публічний URL аватара (напр. /uploads/avatars/…) */
  @Column({ name: "avatar_url", type: "varchar", length: 512, nullable: true })
  avatarUrl: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.ADMIN,
  })
  role: UserRole;

  @Column({ nullable: true })
  refreshToken: string;

  /** Telegram user id (рядок цифр), якщо вхід через Login Widget */
  @Column({ type: "varchar", length: 32, unique: true, nullable: true })
  telegramId: string | null;

  /** Ключ для POST /leads з лендінгів (x-api-key), унікальний на баєра */
  @Column({ name: "leads_api_key", type: "varchar", length: 80, unique: true, nullable: true })
  leadsApiKey: string | null;

  /** POST JSON на новий лід (баєр) */
  @Column({ name: "lead_webhook_url", type: "varchar", length: 1024, nullable: true })
  leadWebhookUrl: string | null;

  /** Макс. лідів за календарний місяць (null = без ліміту) */
  @Column({ name: "monthly_lead_quota", type: "int", nullable: true })
  monthlyLeadQuota: number | null;

  /** Доступ баєра до розділу Facebook (пікселі, CAPI) */
  @Column({ name: "buyer_fb_enabled", type: "boolean", default: true })
  buyerFbEnabled: boolean;

  /** Доступ баєра до розділу Google/GA4 */
  @Column({ name: "buyer_google_enabled", type: "boolean", default: true })
  buyerGoogleEnabled: boolean;

  /**
   * Доступ до «прозорого» сегмента лідів (без прив’язки UTM/полів до FB або Google).
   * Якщо лиш це увімкнено — баєр має лише розділ лідів.
   */
  @Column({ name: "buyer_no_source_enabled", type: "boolean", default: true })
  buyerNoSourceEnabled: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
