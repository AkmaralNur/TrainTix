import type { Request, Response } from 'express'
import { listAllTicketsQuerySchema } from './admin.schema'
import * as service from './admin.service'

// GET /api/admin/tickets
export async function listTickets(req: Request, res: Response) {
  res.json(await service.listAllTickets(listAllTicketsQuerySchema.parse(req.query)))
}

// GET /api/admin/tickets/export — браузер сохранит ответ как файл bookings.csv
export async function exportTickets(req: Request, res: Response) {
  const csv = await service.exportTicketsCsv(listAllTicketsQuerySchema.parse(req.query))
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="bookings.csv"')
  res.send(csv)
}
