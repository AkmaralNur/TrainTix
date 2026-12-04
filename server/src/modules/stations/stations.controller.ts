import type { Request, Response } from 'express'
import { parseId } from '../../utils/parseId'
import * as service from './stations.service'

// GET /api/admin/stations
export async function list(_req: Request, res: Response) {
  res.json(await service.listStations())
}

// POST /api/admin/stations
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createStation(req.user!.id, req.body))
}

// PATCH /api/admin/stations/:id
export async function update(req: Request, res: Response) {
  res.json(await service.updateStation(req.user!.id, parseId(req.params.id), req.body))
}

// GET /api/stations — для всех, только включённые (форма поиска)
export async function listActive(_req: Request, res: Response) {
  res.json(await service.listActiveStations())
}
