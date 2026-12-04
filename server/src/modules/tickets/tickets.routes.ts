import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate'
import { validate } from '../../middleware/validate'
import * as controller from './tickets.controller'
import { bookTicketSchema } from './tickets.schema'

const router = Router()

router.use(authenticate) // все адреса только для вошедших
router.get('/', controller.listMine)
router.get('/:id', controller.getMine)
router.post('/', validate(bookTicketSchema), controller.book)
router.post('/:id/cancel', controller.cancel)

export default router
