import type { Role } from '../db/types'

declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: Role }
    }
  }
}

export {}
