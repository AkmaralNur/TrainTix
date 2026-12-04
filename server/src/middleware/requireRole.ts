import type { NextFunction, Request, Response } from 'express'
import type { Role } from '../db/types'
import * as usersRepo from '../modules/auth/auth.repository'
import { AppError } from '../utils/AppError'

// Пускает дальше только пользователей с нужной ролью (раздел 4.3).
// Ставится ПОСЛЕ authenticate: authenticate отвечает «кто ты», requireRole — «можно ли тебе».
//
// Роль берём из базы, а не из токена: токен живёт 7 дней, и если за это время
// у человека забрали права админа, старый токен не должен их давать.
export const requireRole =
  (...roles: Role[]) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    const user = await usersRepo.findById(req.user!.id)
    if (!user) throw new AppError(401, 'UNAUTHENTICATED')
    if (!roles.includes(user.role)) throw new AppError(403, 'FORBIDDEN')

    req.user = { id: user.id, role: user.role }
    next()
  }
