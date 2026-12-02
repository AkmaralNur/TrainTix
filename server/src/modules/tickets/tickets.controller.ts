import type { Request, Response } from 'express'
import { listTicketsQuerySchema } from './tickets.schema'
import * as ticketsService from './tickets.service'

export function listMine(req: Request, res: Response) {
  const query = listTicketsQuerySchema.parse(req.query)
  res.json(ticketsService.listMyTickets(req.user!.id, query))
}
