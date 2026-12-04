import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate'
import { loginRateLimit } from '../../middleware/loginRateLimit'
import { validate } from '../../middleware/validate'
import * as controller from './auth.controller'
import { loginSchema, registerSchema } from './auth.schema'

const router = Router()

router.post('/register', validate(registerSchema), controller.register)
router.post('/login', loginRateLimit, validate(loginSchema), controller.login) // не больше 10 неудачных попыток за 15 минут
router.post('/logout', authenticate, controller.logout)
router.get('/me', authenticate, controller.me)

export default router
