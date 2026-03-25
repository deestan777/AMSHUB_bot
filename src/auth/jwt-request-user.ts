import { UserRole } from "../users/entities/user.entity"

/** Об'єкт, який passport-jwt кладе в req.user (див. JwtStrategy.validate) */
export interface JwtRequestUser {
  userId: number
  email: string
  role: UserRole
}
