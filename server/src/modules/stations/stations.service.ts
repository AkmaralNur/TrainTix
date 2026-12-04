import { isPgError, PG_UNIQUE_VIOLATION, withTransaction } from '../../db/pool'
import { AppError } from '../../utils/AppError'
import { logAction } from '../audit/audit.repository'
import * as repo from './stations.repository'
import type { CreateStationDto, UpdateStationDto } from './stations.schema'

export function listStations() {
  return repo.findAll()
}

export async function createStation(adminId: number, dto: CreateStationDto) {
  try {
    return await withTransaction(async (tx) => {
      const station = await repo.insert(tx, { ...dto, city: dto.city || null })
      await logAction(tx, { userId: adminId, action: 'STATION_CREATED', entity: 'station', entityId: station.id, details: dto })
      return station
    })
  } catch (err) {
    // UNIQUE на code: такой код уже есть
    if (isPgError(err, PG_UNIQUE_VIOLATION)) throw new AppError(409, 'DUPLICATE', `Код ${dto.code} уже занят`)
    throw err
  }
}

// Название в старых билетах не меняется — там копия (раздел 8)
export async function updateStation(adminId: number, id: number, dto: UpdateStationDto) {
  try {
    return await withTransaction(async (tx) => {
      const station = await repo.update(tx, id, dto)
      if (!station) throw new AppError(404, 'NOT_FOUND')
      await logAction(tx, { userId: adminId, action: 'STATION_UPDATED', entity: 'station', entityId: id, details: dto })
      return station
    })
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) throw new AppError(409, 'DUPLICATE', `Код ${dto.code} уже занят`)
    throw err
  }
}

export function listActiveStations() {
  return repo.findActive()
}
