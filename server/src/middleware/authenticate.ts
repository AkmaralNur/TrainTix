import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { config } from '../config'
import { AppError } from '../utils/AppError'
import type { Role } from '../db/store'

export const TOKEN_COOKIE = 'token'

// Пускает дальше только вошедших: читает JWT из cookie и кладёт пользователя в req.user
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[TOKEN_COOKIE]
  if (!token) throw new AppError(401, 'UNAUTHENTICATED')

  try {
    const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload
    req.user = { id: Number(payload.sub), role: payload.role as Role }
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED')
  }
  next()
}
