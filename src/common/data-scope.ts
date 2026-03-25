import { UserRole } from "../users/entities/user.entity"

/** Хто запитує дані: адмін — усі записи, buyer — лише owner_id = userId */
export type DataScope =
  | { kind: "all" }
  | { kind: "owner"; userId: number }

export function scopeFromJwtUser(user: {
  userId: number
  role: UserRole | string
}): DataScope {
  if (user.role === UserRole.ADMIN) {
    return { kind: "all" }
  }
  return { kind: "owner", userId: user.userId }
}

export function scopeSeesAll(scope: DataScope): boolean {
  return scope.kind === "all"
}
