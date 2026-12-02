import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate'
import * as controller from './tickets.controller'

const router = Router()

router.use(authenticate) // все адреса только для вошедших
router.get('/', controller.listMine)

export default router
