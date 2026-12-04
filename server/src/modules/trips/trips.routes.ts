import { Router } from 'express'
import * as controller from './trips.controller'

// Публичные адреса рейсов: искать и смотреть места можно без входа (раздел 4.2)
const router = Router()

router.get('/search', controller.search) // раньше /:id, иначе 'search' принялся бы за id
router.get('/:id', controller.getPublic)
router.get('/:id/seats', controller.seats)

export default router
