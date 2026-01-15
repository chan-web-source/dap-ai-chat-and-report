import { Router } from 'express'

export const router = Router()

console.log('[router] load projects', 'analyze', 'dap')
router.use('/analyze', require('@/routers/analyze').router)
router.use('/dap', require('@/routers/dap').router)

export default router
