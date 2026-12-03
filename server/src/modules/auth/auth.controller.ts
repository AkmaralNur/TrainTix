import type { Request, Response } from 'express'
import { config } from '../../config'
import type { User } from '../../db/types'
import { TOKEN_COOKIE } from '../../middleware/authenticate'
import * as authService from './auth.service'

const cookieOptions = {
  httpOnly: true, // JS на странице не может прочитать токен
  secure: config.isProduction, // в продакшене — только HTTPS
  sameSite: 'lax' as const,
  path: '/',
}

function setTokenCookie(res: Response, user: User) {
  res.cookie(TOKEN_COOKIE, authService.createToken(user), {
    ...cookieOptions,
    maxAge: config.jwtExpiresInDays * 24 * 60 * 60 * 1000,
  })
}

export async function register(req: Request, res: Response) {
  const user = await authService.register(req.body)
  setTokenCookie(res, user)
  res.status(201).json(authService.toPublicUser(user))
}

export async function login(req: Request, res: Response) {
  const user = await authService.login(req.body)
  setTokenCookie(res, user)
  res.json(authService.toPublicUser(user))
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(TOKEN_COOKIE, cookieOptions)
  res.status(204).end()
}

export async function me(req: Request, res: Response) {
  const user = await authService.getMe(req.user!.id)
  res.json(authService.toPublicUser(user))
}
