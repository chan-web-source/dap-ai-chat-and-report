import _ from 'lodash'
import path from 'path'
import fs from 'fs-extra'
import { Router } from 'express'

import * as llm2 from '@/lib/llm2'
import suuid from 'short-uuid'

import multer from '@/upload-file'

export const router = Router()

router.post(
  '/llm2/chat',
  multer.single('file'),
  wp(async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders && res.flushHeaders()

    const body = _.pick(req.body, [
      'provider',
      'missionId',
      'params',
      'messages',
      'modelOptions',
      'options',
      'tools',
      'jsonSchema'
    ])

    if (typeof body.params === 'string') {
      body.params = JSON.parse(body.params)
    }
    if (typeof body.messages === 'string') {
      body.messages = JSON.parse(body.messages)
    }
    if (typeof body.modelOptions === 'string') {
      body.modelOptions = JSON.parse(body.modelOptions)
    }
    if (typeof body.options === 'string') {
      body.options = JSON.parse(body.options)
    }
    if (typeof body.tools === 'string') {
      body.tools = JSON.parse(body.tools)
    }
    if (typeof body.jsonSchema === 'string') {
      body.jsonSchema = JSON.parse(body.jsonSchema)
    }

    body.provider = body.provider || 'openai'

    const files = [] as Array<{ name: string; path: string }>
    if (req.file) {
      // 檢查有沒有上傳檔案
      const filePath = path.join(req.file.destination, req.file.filename)
      const ext = path.extname(fixFileName(req.file.originalname)).toLowerCase()
      const newFileName = suuid.generate() + ext
      const tmpDir = './local/tmp_files/llm2'
      fs.mkdirsSync(tmpDir)
      const newPath = path.join(tmpDir, newFileName)
      await fs.move(filePath, newPath)
      files.push({ name: fixFileName(req.file.originalname), path: path.resolve(newPath) })
    }

    try {
      await llm2.chatCompletion({
        provider: body.provider,
        missionId: body.missionId,
        params: body.params,
        messages: body.messages,
        modelOptions: body.modelOptions,
        jsonSchema: body.jsonSchema,
        tools: body.tools,
        files,
        onEvent: (event, data) => {
          if (event === 'text') {
            const obj = { event: 'text', text: data.text }
            res.write(`event: data\ndata: ${JSON.stringify(obj)}\n\n`)
          } else if (event === 'end') {
            res.write('event: end\ndata: {"event":"end"}\n\n')
          } else {
            res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          }
        }
      })
    } catch (err) {
      console.error('LLM2 chat error:', err)
      res.write(`event: error\ndata: ${JSON.stringify({ error: err.message })}\n\n`)
    }
    res.end()
  })
)

export default router

function fixFileName(name: string): string {
  // 修正檔名，避免有特殊字元
  return Buffer.from(name, 'latin1').toString('utf8')
}

function wp(fn: any) {
  return async function (req: any, res: any, next: any) {
    try {
      await fn(req, res, next)
    } catch (err) {
      next(err)
    }
  }
}
