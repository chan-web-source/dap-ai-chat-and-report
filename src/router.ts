import { Router } from 'express'

export const router = Router()

console.log('[router] load projects', 'analyze')
router.use('/analyze', require('@/routers/analyze').router)

export default router
