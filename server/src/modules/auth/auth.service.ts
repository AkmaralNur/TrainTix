import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { config } from '../../config'
import type { User } from '../../db/store'
import { AppError } from '../../utils/AppError'
import * as repo from './auth.repository'
import type { LoginDto, RegisterDto } from './auth.schema'

// Что отдаём наружу (без хэша пароля)
export function toPublicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  }
}

export function createToken(user: User): string {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
    expiresIn: `${config.jwtExpiresInDays}d`,
  })
}

export async function register(dto: RegisterDto) {
  if (repo.findByEmail(dto.email)) throw new AppError(409, 'EMAIL_TAKEN')

  const passwordHash = await bcrypt.hash(dto.password, 12)
  // role из запроса не берём — всегда PASSENGER
  return repo.insertUser({ name: dto.name, email: dto.email, passwordHash })
}

export async function login(dto: LoginDto) {
  const user = repo.findByEmail(dto.email)
  const ok = user ? await bcrypt.compare(dto.password, user.passwordHash) : false

  // Одна и та же ошибка, чтобы нельзя было узнать, какие email зарегистрированы
  if (!user || !ok) throw new AppError(401, 'INVALID_CREDENTIALS')
  return user
}

export function getMe(userId: number) {
  const user = repo.findById(userId)
  if (!user) throw new AppError(401, 'UNAUTHENTICATED')
  return user
}
