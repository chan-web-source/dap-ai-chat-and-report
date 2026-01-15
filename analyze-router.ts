import { fixMulterFileName, wp } from '@/lib/utils'
import { Router } from 'express'
import type { NextFunction, Request, Response } from 'express'
import path from 'path'
import fs from 'fs-extra'
import { ParameterError, PermissionError } from '@/lib/errors'
import upload from '@/upload-file'
import { PDFParse } from 'pdf-parse'

const router = Router()

router.post(
  '/doc-extract',
  upload.single('file'),
  fixMulterFileName(['file']),
  wp(async (req, res) => {
    if (!req.file) {
      throw new ParameterError('缺少檔案')
    }
    const fileName = req.file.originalname || ''
    const ext = path.extname(fileName).replace(/^\./, '').toLowerCase()
    const allowedExts = ['txt', 'md', 'pdf']
    if (!allowedExts.includes(ext)) {
      throw new ParameterError('Unsupported file type')
    }
    const run = async () => {
      const savePath = req.file!.path
      if (ext === 'txt' || ext === 'md') {
        const content = await fs.readFile(savePath, 'utf-8')
        return {
          content
        }
      } else if (ext === 'pdf') {
        const buffer = await fs.readFile(savePath)
        const pdf = new PDFParse({ data: buffer })
        const data = await pdf.getText()
        return {
          content: data.text
        }
      } else {
        throw new ParameterError('Unsupported file type')
      }
    }

    run()
      .then((data) => {
        res.json(data)
      })
      .finally(() => {
        // 刪除上傳的檔案
        fs.unlink(req.file!.path).catch(() => {})
      })
  })
)
export { router }
export default router
