import type { Request, Response } from 'express'
import { parseId } from '../../utils/parseId'
import * as service from './routes.service'

// GET /api/admin/routes
export async function list(_req: Request, res: Response) {
  res.json(await service.listRoutes())
}

// GET /api/admin/routes/:id — маршрут, остановки, цены
export async function get(req: Request, res: Response) {
  res.json(await service.getRoute(parseId(req.params.id)))
}

// POST /api/admin/routes
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createRoute(req.user!.id, req.body))
}

// PATCH /api/admin/routes/:id
export async function update(req: Request, res: Response) {
  res.json(await service.updateRoute(req.user!.id, parseId(req.params.id), req.body))
}

// PUT /api/admin/routes/:id/stops
export async function updateStops(req: Request, res: Response) {
  res.json(await service.updateStops(req.user!.id, parseId(req.params.id), req.body.stops))
}

// PUT /api/admin/routes/:id/fares
export async function setFares(req: Request, res: Response) {
  res.json(await service.setFares(req.user!.id, parseId(req.params.id), req.body))
}
