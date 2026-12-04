import type { Request, Response } from 'express'
import { parseId } from '../../utils/parseId'
import * as service from './trains.service'

// GET /api/admin/trains
export async function list(_req: Request, res: Response) {
  res.json(await service.listTrains())
}

// POST /api/admin/trains
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createTrain(req.user!.id, req.body))
}

// PATCH /api/admin/trains/:id
export async function update(req: Request, res: Response) {
  res.json(await service.updateTrain(req.user!.id, parseId(req.params.id), req.body))
}

// GET /api/admin/trains/:id/carriages
export async function listCarriages(req: Request, res: Response) {
  res.json(await service.getTrainWithCarriages(parseId(req.params.id)))
}

// POST /api/admin/trains/:id/carriages
export async function addCarriage(req: Request, res: Response) {
  res.status(201).json(await service.addCarriage(req.user!.id, parseId(req.params.id), req.body))
}

// PATCH /api/admin/carriages/:id
export async function updateCarriage(req: Request, res: Response) {
  res.json(await service.updateCarriage(req.user!.id, parseId(req.params.id), req.body))
}

// PATCH /api/admin/seats/:id
export async function updateSeat(req: Request, res: Response) {
  res.json(await service.updateSeat(req.user!.id, parseId(req.params.id), req.body.isActive))
}
