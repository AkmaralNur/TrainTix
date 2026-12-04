import type { Request, Response } from 'express'
import { parseId } from '../../utils/parseId'
import { listTripsQuerySchema, searchQuerySchema, seatsQuerySchema, tripQuerySchema } from './trips.schema'
import * as service from './trips.service'

// GET /api/admin/trips
export async function list(req: Request, res: Response) {
  res.json(await service.listTrips(listTripsQuerySchema.parse(req.query)))
}

// GET /api/admin/trips/:id
export async function get(req: Request, res: Response) {
  res.json(await service.getTrip(parseId(req.params.id)))
}

// POST /api/admin/trips — создать рейсы на даты
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createTrips(req.user!.id, req.body))
}

// PATCH /api/admin/trips/:id/schedule
export async function updateSchedule(req: Request, res: Response) {
  res.json(await service.updateSchedule(req.user!.id, parseId(req.params.id), req.body))
}

// POST /api/admin/trips/:id/cancel
export async function cancel(req: Request, res: Response) {
  res.json(await service.cancelTrip(req.user!.id, parseId(req.params.id), req.body))
}

// ===== Для всех (без входа) =====

// GET /api/trips/search?from=1&to=2&date=2026-12-05
export async function search(req: Request, res: Response) {
  res.json(await service.searchTrips(searchQuerySchema.parse(req.query)))
}

// GET /api/trips/:id?from=0&to=1
export async function getPublic(req: Request, res: Response) {
  const { from, to } = tripQuerySchema.parse(req.query)
  res.json(await service.getPublicTrip(parseId(req.params.id), from, to))
}

// GET /api/trips/:id/seats?from=0&to=1
export async function seats(req: Request, res: Response) {
  const { from, to } = seatsQuerySchema.parse(req.query)
  res.json(await service.getSeatMap(parseId(req.params.id), from, to))
}
