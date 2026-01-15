import { delay, fixMulterFileName, wp, getQueryInt } from '@/lib/utils'
import { Router } from 'express'
import type { NextFunction, Request, Response } from 'express'
import _ from 'lodash'
import * as agent from '../../lib/dap/agent'
import * as settings from '../../lib/dap/agent_settings'
import * as agentTemplate from '../../lib/dap/agent_template'
import * as tSettings from '../../lib/dap/agent_template_settings'
import jwt from '@/lib/jwt'
import { ParameterError, PermissionError } from '@/lib/errors'
import upload from '@/upload-file'
import * as chatApi from '../../lib/dap/conv-api'
import * as limit from '../../lib/dap/limit'

import analyzeRouter from '../../lib/dap/analyze-router'

// base path: /dap
// 例如: /agent => /dap/agent

export const router = Router()
router.use('/analyze', analyzeRouter)
initAgentApi(router)
initAgentTemplateApi(router)
initChatApi(router)

router.post(
  '/auth',
  wp(async (req, res) => {
    const token = (req.headers.authorization || '').replace(/^[Bb]earer\s+/, '')
    const check = await checkToken(token)
    const roles = [] as string[]
    if (check.available && check.results) {
      const isAdmin = check.results!.payload.role === 'admin'
      if (isAdmin) {
        roles.push(...['admin', 'voiss'])
      }
    }

    res.json({
      available: check.available,
      roles,
      message: check.message
    })
  })
)
router.get(
  '/limit',
  wp(async (req, res) => {
    const token = (req.headers.authorization || '').replace(/^[Bb]earer\s+/, '')
    const items = await limit.getLimitsByName((req.query.name as string) || 'user.*')

    res.json({
      items
    })
  })
)

// chat 相關 API，主要用於對話互動的紀錄
function initChatApi(router: Router) {
  // TODO: 後續要接收 token 然後待入 user_id
  // 建立新的對話紀錄
  router.post(
    '/chat/conv',
    wp(async (req, res) => {
      try {
        const convData = await chatApi.createConv(req.body)
        if (req.body.datas) {
          const datas = req.body.datas as Record<string, any>
          for (const key in datas) {
            await chatApi.setConvData(convData.id, key, datas[key])
          }
        }
        res.json(convData)
      } catch (err) {
        console.error(err)
        throw new ParameterError('建立對話紀錄失敗')
      }
    })
  )
  // 在指定對話紀錄中新增訊息
  router.post(
    '/chat/conv/:convId/message',
    wp(async (req, res) => {
      try {
        const data = _.pick(req.body, ['type', 'role', 'content', /* 'audio_id', */ 'details'])
        const messageData = await chatApi.appendConvMessage(req.params.convId, data)
        res.json(messageData)
      } catch (err) {
        console.error(err)
        throw new ParameterError('新增對話訊息失敗')
      }
    })
  )

  router.post(
    '/chat/conv/:convId/message/:msgId/stt_audio',
    upload.single('audio'),
    wp(async (req, res) => {
      try {
        if (!req.file) {
          throw new ParameterError('缺少 audio 檔案')
        }
        const type = req.body.type || req.file.mimetype || 'application/octet-stream'
        const audio = {
          path: req.file.path,
          mimetype: type
        }
        if (await chatApi.repository.getDapConv(req.params.convId)) {
          const result = await chatApi.attachConvMessageSTTAudio(req.params.msgId, audio)
          res.json(result)
        } else {
          throw new ParameterError('Conversation not found')
        }
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )
}

// agent 相關路由
function initAgentApi(router: Router) {
  router.get(
    '/agent',
    handleToken({ optional: true }),
    wp(async (req, res) => {
      const userId = (req.jwt?.payload?.sub as string) || null
      const name = req.query.name as string | undefined
      try {
        if (name) {
          const items = await agent.searchAgents({ names: [name], ownerId: userId || null })
          res.json(items)
        } else {
          const items = await agent.searchAgents({ ownerId: userId || null })
          res.json(items)
        }
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.get(
    '/agent/:agentId',
    wp(async (req, res) => {
      try {
        const item = await agent.getAgent(req.params.agentId)
        if (!item) return res.status(404).json({ error: 'Agent not found' })
        res.json(item)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.post(
    '/agent',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const isAdmin = req.jwt!.payload.role === 'admin'

        if (!isAdmin) {
          const [userLimit] = await limit.getLimitsByName(
            (req.query.name as string) || 'user.agent_count'
          )
          if (userLimit) {
            const currentCount = await agent.countUserAgents(userId)
            const check = limit.checkLimit(
              currentCount,
              userLimit.name,
              userLimit.value,
              userLimit.unit_name
            )
            if (check.value <= 0) {
              throw new ParameterError('已達到可建立的 agent 數量上限')
            }
          }
        }
        const agentData = await agent.createAgent(userId, req.body)
        res.json(agentData)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.patch(
    '/agent/:agentId',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const check = await checkAgentOwner(userId, req.params.agentId)
        if (check.isOwner) {
          const item = await agent.updateAgent(req.params.agentId, req.body)
          res.json(item)
        } else {
          res.status(check.code).json({ error: check.message })
        }
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.delete(
    '/agent/:agentId',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const check = await checkAgentOwner(userId, req.params.agentId)
        if (check.isOwner) {
          const ok = await agent.deleteAgent(req.params.agentId)
          res.json({ success: ok })
        } else {
          res.status(check.code).json({ error: check.message })
        }
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.post(
    '/agent/:agentId/publish',
    handleToken(),
    wp(async (req, res) => {
      const userId = req.jwt!.payload.sub as string
      const agentData = await agent.getAgent(req.params.agentId) // 確認 agent 存在
      if (!agentData) {
        throw new ParameterError('Agent not found')
      }
      if (agentData.status !== 'not_ready') {
        throw new ParameterError('Wrong agent status')
      }
      const check = await checkAgentOwner(userId, req.params.agentId)
      if (!check.isOwner) {
        res.status(check.code).json({ error: check.message })
        return
      }
      try {
        await agent.changeAgentStatus(req.params.agentId, 'pending')
        await delay(2000)
        await agent.changeAgentStatus(req.params.agentId, 'ready')
        res.json({})
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  // settings 相關路由
  router.get(
    '/agent/:agentId/settings',
    wp(async (req, res) => {
      try {
        const names =
          typeof req.query.names === 'string'
            ? req.query.names.split(',')
            : Array.isArray(req.query.names)
              ? (req.query.names as string[])
              : undefined
        const settingsData = await settings.loadAgentSettings(req.params.agentId, {
          names
        })
        res.json(settingsData)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.post(
    '/agent/:agentId/settings',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const check = await checkAgentOwner(userId, req.params.agentId)
        if (!check.isOwner) {
          res.status(check.code).json({ error: check.message })
          return
        }
        const ok = await settings.updateAgentSettings(req.params.agentId, req.body)
        res.json({ success: ok })
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.get(
    '/agent/:agentId/settings/:name',
    wp(async (req, res) => {
      try {
        const setting = await settings.getAgentSetting(req.params.agentId, req.params.name)
        if (!setting) return res.status(404).json({ error: 'Setting not found' })
        res.json(setting)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.get(
    '/agent/:agentId/conv_logs',
    wp(async (req, res) => {
      try {
        const agentId = req.params.agentId

        const page = getQueryInt(req, 'page', 1)
        const projectId = req.query.project_id as string | undefined

        const convs = await chatApi.adminSearchConv({
          project_id: projectId,
          agent_id: agentId,
          page
        })
        res.json(convs)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )
}

function initAgentTemplateApi(router: Router) {
  // agent-template 相關路由
  router.post(
    '/agent_template',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const templateData = await agentTemplate.createAgentTemplate(userId, req.body)
        res.json(templateData)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.get(
    '/agent_template',
    handleToken({
      optional: true
    }),
    wp(async (req, res) => {
      try {
        const parseFilter = () => {
          // 預設為 public

          // public 表示只取 public 的 template
          if (!req.query.filter || req.query.filter === 'public') {
            return { public: true }
          }
          // self 表示只取自己的 template
          if (req.query.filter === 'self') {
            const userId = req.jwt?.payload.sub as string | undefined
            if (!userId) {
              throw new PermissionError('Missing token for self templates request')
            }
            return { ownerId: userId }
          }
          if (req.query.filter === 'all') {
            // TODO: 未來可加入 admin 權限驗證
            return {
              // 不過濾
            }
          }
          throw new ParameterError('Invalid filter value')
        }
        const opts = parseFilter()
        const items = await agentTemplate.getAgentTemplates({
          ownerId: opts.ownerId,
          public: opts.public
        })
        res.json(items)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.get(
    '/agent_template/:templateId',
    wp(async (req, res) => {
      try {
        const item = await agentTemplate.getAgentTemplate(req.params.templateId)
        if (!item) return res.status(404).json({ error: 'AgentTemplate not found' })
        res.json(item)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.patch(
    '/agent_template/:templateId',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const check = await checkTemplateOwner(userId, req.params.templateId)
        if (!check.isOwner) {
          res.status(check.code).json({ error: check.message })
          return
        }
        const patch = {
          ...req.body
        }
        delete patch.ownerId // 不允許變更擁有者
        delete patch.id // 不允許變更 ID
        delete patch.created_at // 不允許變更建立時間
        delete patch.updated_at // 不允許變更更新時間
        const item = await agentTemplate.updateAgentTemplate(req.params.templateId, req.body)
        res.json(item)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  // settings 相關路由
  router.get(
    '/agent_template/:templateId/settings',
    wp(async (req, res) => {
      try {
        const names =
          typeof req.query.names === 'string'
            ? req.query.names.split(',')
            : Array.isArray(req.query.names)
              ? (req.query.names as string[])
              : undefined
        const settingsData = await tSettings.loadTemplateSettings(req.params.templateId, {
          names
        })
        res.json(settingsData)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.post(
    '/agent_template/:templateId/settings',
    handleToken(),
    wp(async (req, res) => {
      try {
        const userId = req.jwt!.payload.sub as string
        const check = await checkTemplateOwner(userId, req.params.templateId)
        if (!check.isOwner) {
          res.status(check.code).json({ error: check.message })
          return
        }
        const ok = await tSettings.updateTemplateSettings(req.params.templateId, req.body)
        res.json({ success: ok })
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )

  router.get(
    '/agent_template/:templateId/settings/:name',
    wp(async (req, res) => {
      try {
        const setting = await tSettings.getTemplateSetting(req.params.templateId, req.params.name)
        if (!setting) return res.status(404).json({ error: 'Setting not found' })
        res.json(setting)
      } catch (err) {
        throw new ParameterError(err.message)
      }
    })
  )
}

type CheckTokenResults = {
  available: boolean
  message?: string
  results?: Awaited<ReturnType<typeof jwt.verifyToken>>
}

async function checkToken(token: string): Promise<CheckTokenResults> {
  if (!token) {
    return { available: false, message: '缺少 token' }
  }
  return await jwt
    .verifyToken(token, { preset: 'aicoach' })
    .then((res) => {
      if (!res.valid) {
        return { available: false, message: res.message }
      } else {
        // 目前只接受 iss = aicoach 且 role = admin 的 token
        const { iss, role } = res.payload as any
        if (iss !== 'aicoach') {
          return { available: false, message: '無效的 token 對象' }
        }
        return {
          available: true,
          message: '',
          results: res
        }
      }
    })
    .catch(() => {
      return { available: false, message: 'Token 驗證失敗' }
    })
}

type handleTokenOptions = {
  optional?: boolean
}

/**
 * 先基本驗證 token 是否可用
 * 特定路由的細節權限控管會再另外處理
 * @returns
 */
function handleToken(opts: handleTokenOptions = {}) {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = (req.headers.authorization || '').replace(/^[Bb]earer\s+/, '')

    if (opts.optional && !token) {
      return next()
    }

    checkToken(token)
      .then((results) => {
        if (results.available && 'results' in results) {
          req.jwt = results.results
          next()
        } else {
          next(new PermissionError(results.message || '無效的 token'))
        }
      })
      .catch((err) => {
        // 未知錯誤
        next(err)
      })
  }
}

async function checkAgentOwner(userId: string, agentId: string) {
  try {
    const item = await agent.getAgentOwner(agentId)
    if (!item) return { isOwner: false, code: 404, message: 'Agent not found' }
    if (item.ownerId !== userId) {
      return { isOwner: false, code: 401, message: 'Permission denied' }
    }
    return { isOwner: true }
  } catch (e) {
    console.error(e)
    return { isOwner: false, code: 500, message: 'System error' }
  }
}

async function checkTemplateOwner(userId: string, templateId: string) {
  try {
    const item = await agentTemplate.getTemplateOwner(templateId)
    if (!item) return { isOwner: false, code: 404, message: 'Template not found' }
    if (item.ownerId !== userId) {
      return { isOwner: false, code: 401, message: 'Permission denied' }
    }
    return { isOwner: true }
  } catch (e) {
    console.error(e)
    return { isOwner: false, code: 500, message: 'System error' }
  }
}

export default router
