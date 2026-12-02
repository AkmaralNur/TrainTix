import type { Role } from '../db/store'

declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: Role }
    }
  }
}

export {}
