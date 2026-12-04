import { Router } from 'express'
import * as controller from './stations.controller'

// Публичные адреса станций (без входа)
const router = Router()

router.get('/', controller.listActive)

export default router
