import { isPgError, PG_UNIQUE_VIOLATION, withTransaction } from '../../db/pool'
import { AppError } from '../../utils/AppError'
import { logAction } from '../audit/audit.repository'
import * as repo from './trains.repository'
import type { CreateCarriageDto, CreateTrainDto, UpdateCarriageDto, UpdateTrainDto } from './trains.schema'

// Ошибка «уже проданы билеты» со списком номеров — админ увидит, какие билеты мешают
function hasTicketsError(tickets: { ticketNumber: string }[]) {
  return new AppError(409, 'HAS_CONFIRMED_TICKETS', undefined, {
    count: tickets.length,
    tickets: tickets.slice(0, 20).map((t) => t.ticketNumber),
  })
}

// ===== Поезда =====

export function listTrains() {
  return repo.findAllTrains()
}

export async function createTrain(adminId: number, dto: CreateTrainDto) {
  try {
    return await withTransaction(async (tx) => {
      const train = await repo.insertTrain(tx, { number: dto.number, name: dto.name || null })
      await logAction(tx, { userId: adminId, action: 'TRAIN_CREATED', entity: 'train', entityId: train.id, details: dto })
      return train
    })
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) throw new AppError(409, 'DUPLICATE', `Поезд ${dto.number} уже есть`)
    throw err
  }
}

export async function updateTrain(adminId: number, id: number, dto: UpdateTrainDto) {
  try {
    return await withTransaction(async (tx) => {
      if (!(await repo.findTrainById(id, tx))) throw new AppError(404, 'NOT_FOUND')

      // Выключить поезд, на который уже проданы будущие билеты, нельзя (10.8)
      if (dto.isActive === false) {
        const tickets = await repo.findFutureTicketsForTrain(id, tx)
        if (tickets.length) throw hasTicketsError(tickets)
      }

      const train = await repo.updateTrain(tx, id, dto)
      await logAction(tx, { userId: adminId, action: 'TRAIN_UPDATED', entity: 'train', entityId: id, details: dto })
      return train
    })
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) throw new AppError(409, 'DUPLICATE', `Поезд ${dto.number} уже есть`)
    throw err
  }
}

// ===== Вагоны и места =====

export async function getTrainWithCarriages(trainId: number) {
  const train = await repo.findTrainById(trainId)
  if (!train) throw new AppError(404, 'NOT_FOUND')
  return { ...train, carriages: await repo.findCarriagesWithSeats(trainId) }
}

// Добавить вагон: запись в carriages + сразу все места по схеме (10.10). Одна транзакция
export async function addCarriage(adminId: number, trainId: number, dto: CreateCarriageDto) {
  try {
    return await withTransaction(async (tx) => {
      if (!(await repo.findTrainById(trainId, tx))) throw new AppError(404, 'NOT_FOUND')

      const carriage = await repo.insertCarriage(tx, trainId, dto)
      const seats = await repo.insertSeats(tx, trainId, dto.carriageNo, dto.rowsCount, dto.layout)

      await logAction(tx, {
        userId: adminId,
        action: 'CARRIAGE_ADDED',
        entity: 'carriage',
        entityId: carriage.id,
        details: { trainId, ...dto, seats: seats.length },
      })
      return { ...carriage, seats }
    })
  } catch (err) {
    // UNIQUE (train_id, carriage_no): вагон с таким номером уже есть
    if (isPgError(err, PG_UNIQUE_VIOLATION)) throw new AppError(409, 'DUPLICATE', `Вагон ${dto.carriageNo} уже есть`)
    throw err
  }
}

// Изменить класс или выключить вагон — нельзя, если в нём есть будущие билеты (10.8)
export async function updateCarriage(adminId: number, id: number, dto: UpdateCarriageDto) {
  return withTransaction(async (tx) => {
    const carriage = await repo.findCarriageById(id, tx)
    if (!carriage) throw new AppError(404, 'NOT_FOUND')

    const changesClass = dto.seatClass !== undefined && dto.seatClass !== carriage.seatClass
    if (changesClass || dto.isActive === false) {
      const tickets = await repo.findFutureTicketsForCarriage(carriage.trainId, carriage.carriageNo, tx)
      if (tickets.length) throw hasTicketsError(tickets)
    }

    const updated = await repo.updateCarriage(tx, id, dto)
    await logAction(tx, { userId: adminId, action: 'CARRIAGE_UPDATED', entity: 'carriage', entityId: id, details: dto })
    return updated
  })
}

// Включить/выключить место. Выключить нельзя, если на него есть будущие билеты (10.8)
export async function updateSeat(adminId: number, id: number, isActive: boolean) {
  return withTransaction(async (tx) => {
    const seat = await repo.findSeatById(id, tx)
    if (!seat) throw new AppError(404, 'NOT_FOUND')

    if (!isActive) {
      const tickets = await repo.findFutureTicketsForSeat(id, tx)
      if (tickets.length) throw hasTicketsError(tickets)
    }

    const updated = await repo.updateSeat(tx, id, isActive)
    await logAction(tx, {
      userId: adminId,
      action: 'SEAT_UPDATED',
      entity: 'seat',
      entityId: id,
      details: { seatLabel: seat.seatLabel, carriageNo: seat.carriageNo, isActive },
    })
    return updated
  })
}
