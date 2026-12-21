import type { Db } from '../../db/pool'
import { pool, withTransaction } from '../../db/pool'
import type { SeatClass } from '../../db/types'
import { AppError } from '../../utils/AppError'
import { validationError } from '../../utils/validationError'
import { logAction } from '../audit/audit.repository'
import * as stationsRepo from '../stations/stations.repository'
import * as trainsRepo from '../trains/trains.repository'
import * as repo from './routes.repository'
import type { CreateRouteDto, RouteStopDto, SetFaresDto, UpdateRouteDto } from './routes.schema'

type Pair = { from: number; to: number; seatClass: SeatClass }

// Для каких участков (пар остановок) ещё нет цены — по каждому классу, который есть в поезде
export function findMissingFares(stopsCount: number, fares: Pair[], classes: SeatClass[]): Pair[] {
  const has = new Set(fares.map((f) => `${f.from}-${f.to}-${f.seatClass}`))
  const missing: Pair[] = []
  for (const seatClass of classes) {
    for (let from = 0; from < stopsCount; from++) {
      for (let to = from + 1; to < stopsCount; to++) {
        if (!has.has(`${from}-${to}-${seatClass}`)) missing.push({ from, to, seatClass })
      }
    }
  }
  return missing
}

// Все станции из списка должны существовать
async function checkStations(db: Db, stops: RouteStopDto[]) {
  const ids = stops.map((s) => s.stationId)
  const found = await stationsRepo.findByIds(ids, db)
  const missing = ids.filter((id) => !found.some((s) => s.id === id))
  if (missing.length) throw validationError('stops', `Станция не найдена: id ${missing.join(', ')}`)
  return found
}

// Маршрут целиком: основное + остановки + цены + каких цен не хватает
async function getRouteDetails(id: number, db: Db = pool) {
  const route = await repo.findRouteById(id, db)
  if (!route) throw new AppError(404, 'NOT_FOUND')
  // По очереди, а не Promise.all: внутри транзакции у нас одно соединение,
  // а одно соединение выполняет запросы только по одному
  const stops = await repo.findStops(id, db)
  const fares = await repo.findFares(id, db)
  const classes = await repo.findTrainSeatClasses(route.trainId, db)
  return { ...route, stops, fares, missingFares: findMissingFares(stops.length, fares, classes) }
}

export function listRoutes() {
  return repo.findAllRoutes()
}

export function getRoute(id: number) {
  return getRouteDetails(id)
}

// Создать маршрут вместе с остановками (одна транзакция)
export async function createRoute(adminId: number, dto: CreateRouteDto) {
  return withTransaction(async (tx) => {
    if (!(await trainsRepo.findTrainById(dto.trainId, tx))) throw validationError('trainId', 'Поезд не найден')
    const stations = await checkStations(tx, dto.stops)

    // Часовой пояс не указан — берём пояс первой станции
    const timezone = dto.timezone ?? stations.find((s) => s.id === dto.stops[0].stationId)!.timezone

    const id = await repo.insertRoute(tx, { ...dto, timezone })
    await repo.replaceStops(tx, id, dto.stops)
    await logAction(tx, { userId: adminId, action: 'ROUTE_CREATED', entity: 'route', entityId: id, details: { ...dto, timezone } })
    return getRouteDetails(id, tx)
  })
}

// Изменить название, поезд, время отправления, пояс, включить/выключить.
// Уже созданные рейсы не меняются — у них своё расписание в trip_stops
export async function updateRoute(adminId: number, id: number, dto: UpdateRouteDto) {
  return withTransaction(async (tx) => {
    if (dto.trainId && !(await trainsRepo.findTrainById(dto.trainId, tx))) throw validationError('trainId', 'Поезд не найден')
    if (!(await repo.updateRoute(tx, id, dto))) throw new AppError(404, 'NOT_FOUND')
    await logAction(tx, { userId: adminId, action: 'ROUTE_UPDATED', entity: 'route', entityId: id, details: dto })
    return getRouteDetails(id, tx)
  })
}

// Заменить остановки. Цены привязаны к номерам остановок, поэтому переносим их по станциям:
// цена «Бишкек → Токмок» остаётся у «Бишкек → Токмок», даже если номера поменялись.
// Цены участков, которых больше нет, удаляются. Старые рейсы не меняются.
export async function updateStops(adminId: number, id: number, stops: RouteStopDto[]) {
  return withTransaction(async (tx) => {
    const route = await repo.findRouteById(id, tx)
    if (!route) throw new AppError(404, 'NOT_FOUND')
    await checkStations(tx, stops)

    const oldStops = await repo.findStops(id, tx)
    const oldFares = await repo.findFares(id, tx)
    const newOrder = (stationId: number | undefined) => stops.findIndex((s) => s.stationId === stationId)
    const keptFares = oldFares.flatMap((f) => {
      const from = newOrder(oldStops[f.from]?.stationId)
      const to = newOrder(oldStops[f.to]?.stationId)
      return from >= 0 && to > from ? [{ ...f, from, to }] : []
    })

    await repo.replaceStops(tx, id, stops)
    await repo.replaceFares(tx, id, keptFares, oldFares[0]?.currency ?? 'KGS')
    await logAction(tx, {
      userId: adminId,
      action: 'ROUTE_UPDATED',
      entity: 'route',
      entityId: id,
      details: { stops, faresKept: keptFares.length, faresRemoved: oldFares.length - keptFares.length },
    })
    return getRouteDetails(id, tx)
  })
}

// Задать цены (заменяет все цены маршрута). Действуют только на новые продажи —
// в купленных билетах цена своя (копия)
export async function setFares(adminId: number, id: number, dto: SetFaresDto) {
  return withTransaction(async (tx) => {
    const route = await repo.findRouteById(id, tx)
    if (!route) throw new AppError(404, 'NOT_FOUND')

    const stopsCount = (await repo.findStops(id, tx)).length
    const bad = dto.fares.findIndex((f) => f.to >= stopsCount)
    if (bad >= 0) throw validationError(`fares.${bad}`, `В маршруте только ${stopsCount} остановок (номера 0–${stopsCount - 1})`)

    await repo.replaceFares(tx, id, dto.fares, dto.currency)
    await logAction(tx, { userId: adminId, action: 'FARES_UPDATED', entity: 'route', entityId: id, details: { count: dto.fares.length } })
    return getRouteDetails(id, tx)
  })
}
