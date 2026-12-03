import type { Request, Response } from 'express'
import { AppError } from '../../utils/AppError'
import { listTicketsQuerySchema } from './tickets.schema'
import * as ticketsService from './tickets.service'

// GET /api/tickets — мои билеты
export function listMine(req: Request, res: Response) {
  const query = listTicketsQuerySchema.parse(req.query)
  res.json(ticketsService.listMyTickets(req.user!.id, query))
}

// GET /api/tickets/:id — один мой билет
export function getMine(req: Request, res: Response) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw new AppError(404, 'NOT_FOUND')
  res.json(ticketsService.getMyTicket(req.user!.id, id))
}

// POST /api/tickets — забронировать
export function book(req: Request, res: Response) {
  const ticket = ticketsService.bookTicket(req.user!.id, req.body)
  res.status(201).json(ticket)
}
