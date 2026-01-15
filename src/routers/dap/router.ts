import { wp } from '@/lib/utils'
import { Router } from 'express'
import { ParameterError } from '@/lib/errors'
import upload from '@/upload-file'
import * as agent from '../../lib/dap/agent'
import * as settings from '../../lib/dap/agent_settings'
import * as agentTemplate from '../../lib/dap/agent_template'
import * as tSettings from '../../lib/dap/agent_template_settings'
import * as chatApi from '../../lib/dap/conv-api'

// base path: /dap
// 例如: /agent => /dap/agent

export const router = Router()
initAgentApi(router)
initAgentTemplateApi(router)
initChatApi(router)

// chat 相關 API，主要用於對話互動的紀錄
function initChatApi(router: Router) {
  // POST /dap/chat/conv - Create conversation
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

  // POST /dap/chat/conv/{convId}/message - Append message
  router.post(
    '/chat/conv/:convId/message',
    wp(async (req, res) => {
      try {
        const data = {
          type: req.body.type,
          role: req.body.role,
          content: req.body.content,
          details: req.body.details
        }
        const messageData = await chatApi.appendConvMessage(req.params.convId, data)
        res.json(messageData)
      } catch (err) {
        console.error(err)
        throw new ParameterError('新增對話訊息失敗')
      }
    })
  )

  // POST /dap/chat/conv/{convId}/message/{messageId}/stt_audio - Upload STT audio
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
  // GET /dap/agent/{agentId}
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

  // GET /dap/agent/{agentId}/settings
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
}

function initAgentTemplateApi(router: Router) {
  // GET /dap/agent_template/{templateId}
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

  // GET /dap/agent_template/{templateId}/settings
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
}

export default router
