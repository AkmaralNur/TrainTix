import type { Request, Response } from 'express'
import { AppError } from '../../utils/AppError'
import { parseId } from '../../utils/parseId'
import { listTicketsQuerySchema } from './tickets.schema'
import * as ticketsService from './tickets.service'

// GET /api/tickets — мои билеты
export async function listMine(req: Request, res: Response) {
  const query = listTicketsQuerySchema.parse(req.query)
  res.json(await ticketsService.listMyTickets(req.user!.id, query))
}

// GET /api/tickets/:id — один мой билет
export async function getMine(req: Request, res: Response) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw new AppError(404, 'NOT_FOUND')
  res.json(await ticketsService.getMyTicket(req.user!.id, id))
}

// POST /api/tickets — забронировать
export async function book(req: Request, res: Response) {
  const ticket = await ticketsService.bookTicket(req.user!.id, req.body)
  res.status(201).json(ticket)
}

// POST /api/tickets/:id/cancel — отменить свой билет
export async function cancel(req: Request, res: Response) {
  res.json(await ticketsService.cancelMyTicket(req.user!.id, parseId(req.params.id)))
}
