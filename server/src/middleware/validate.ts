import type { NextFunction, Request, Response } from 'express'
import type { ZodTypeAny } from 'zod'

// Проверяет тело запроса по схеме zod.
// Если данные неправильные — ZodError, его превратит в 400 errorHandler.
export const validate = (schema: ZodTypeAny) => (req: Request, _res: Response, next: NextFunction) => {
  req.body = schema.parse(req.body)
  next()
}
