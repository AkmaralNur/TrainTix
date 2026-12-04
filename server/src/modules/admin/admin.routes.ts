import { Router } from 'express'
import { validate } from '../../middleware/validate'
import * as routes from '../routes/routes.controller'
import { createRouteSchema, setFaresSchema, updateRouteSchema, updateStopsSchema } from '../routes/routes.schema'
import * as stations from '../stations/stations.controller'
import { createStationSchema, updateStationSchema } from '../stations/stations.schema'
import * as trains from '../trains/trains.controller'
import {
  createCarriageSchema,
  createTrainSchema,
  updateCarriageSchema,
  updateSeatSchema,
  updateTrainSchema,
} from '../trains/trains.schema'
import * as trips from '../trips/trips.controller'
import { cancelTripSchema, createTripsSchema, updateScheduleSchema } from '../trips/trips.schema'
import * as admin from './admin.controller'

// Все адреса администратора: /api/admin/...
// Проверка «вошёл ли» и «админ ли» стоит один раз в app.ts — для всего этого роутера сразу
const router = Router()

// Станции
router.get('/stations', stations.list)
router.post('/stations', validate(createStationSchema), stations.create)
router.patch('/stations/:id', validate(updateStationSchema), stations.update)

// Поезда, вагоны, места
router.get('/trains', trains.list)
router.post('/trains', validate(createTrainSchema), trains.create)
router.patch('/trains/:id', validate(updateTrainSchema), trains.update)
router.get('/trains/:id/carriages', trains.listCarriages)
router.post('/trains/:id/carriages', validate(createCarriageSchema), trains.addCarriage)
router.patch('/carriages/:id', validate(updateCarriageSchema), trains.updateCarriage)
router.patch('/seats/:id', validate(updateSeatSchema), trains.updateSeat)

// Маршруты, остановки, цены
router.get('/routes', routes.list)
router.post('/routes', validate(createRouteSchema), routes.create)
router.get('/routes/:id', routes.get)
router.patch('/routes/:id', validate(updateRouteSchema), routes.update)
router.put('/routes/:id/stops', validate(updateStopsSchema), routes.updateStops)
router.put('/routes/:id/fares', validate(setFaresSchema), routes.setFares)

// Рейсы
router.get('/trips', trips.list)
router.post('/trips', validate(createTripsSchema), trips.create)
router.get('/trips/:id', trips.get)
router.patch('/trips/:id/schedule', validate(updateScheduleSchema), trips.updateSchedule)
router.post('/trips/:id/cancel', validate(cancelTripSchema), trips.cancel)

// Бронирования (export — раньше /:id, иначе 'export' принялся бы за id)
router.get('/tickets/export', admin.exportTickets)
router.get('/tickets', admin.listTickets)

export default router
