import suuid from 'short-uuid'
import { StorageManager } from '@/lib/gcp/storage-manager'
import { NotFoundError } from '@/lib/errors'
import * as rep from './repository'
import _ from 'lodash'

type createConvOptions = {
  project_id: string
  agent_id: string
  user_id?: string
  ano_user_id?: string
  audio_id?: string
}

let sttSM: StorageManager | null = null

export async function createConv(opts: createConvOptions) {
  return rep.createDapConv({
    project_id: opts.project_id,
    agent_id: opts.agent_id,
    user_id: opts.user_id,
    ano_user_id: opts.ano_user_id
  })
}

type appendConvMessageOptions = {
  type: string
  role: string
  content: string
  stt_audio_id?: string | null
  details?: Record<string, any>
}
export async function appendConvMessage(convId: string, opts: appendConvMessageOptions) {
  return rep.createDapConvMessage({
    conv_id: convId,
    type: opts.type,
    role: opts.role,
    content: opts.content,
    stt_audio_id: opts.stt_audio_id || null,
    details: opts.details || null
  })
}

export async function setConvData(convId: string, name: string, data: any) {
  const exists = await rep.getDapConv(convId)
  if (!exists) {
    throw new NotFoundError('DapConv not found')
  }
  return rep.setDapConvData(convId, name, data)
}

type searchConvOptions = {
  project_id?: string
  agent_id?: string
  user_id?: string
  ano_user_id?: string

  page?: number
}
export async function adminSearchConv(opts: searchConvOptions) {
  const page = opts.page && opts.page > 0 ? opts.page : 1
  const convList = await rep.searchDapConv({
    project_ids: opts.project_id ? [opts.project_id] : undefined,
    agent_ids: opts.agent_id ? [opts.agent_id] : undefined,
    user_ids: opts.user_id ? [opts.user_id] : undefined,
    ano_user_ids: opts.ano_user_id ? [opts.ano_user_id] : undefined,

    message_required: true,

    limit: 20,
    offset: (page - 1) * 20
  })
  const convIds = convList.map((c) => c.id)
  const allMessages = await rep.searchDapConvMessage({
    conv_ids: convIds
  })
  const allDatas = await rep.searchDapConvData({
    conv_ids: convIds
  })

  const allMessagesMap = _.groupBy(allMessages, (m) => m.conv_id)
  const allDatasMap = _.groupBy(allDatas, (d) => d.conv_id)

  const datasToDict = (datas: typeof allDatas) => {
    const dict: Record<string, any> = {}
    for (const d of datas) {
      try {
        dict[d.name] = JSON.parse(d.data)
      } catch (err) {
        dict[d.name] = null
      }
    }
    return dict
  }

  const fullDatas = convList.map((conv) => {
    return {
      ...conv,
      messages: allMessagesMap[conv.id] || [],
      datas: datasToDict(allDatasMap[conv.id] || [])
    }
  })
  return fullDatas
}

export async function attachConvMessageSTTAudio(
  messageId: string,
  audio: { path: string; mimetype: string }
) {
  const sm = getSTTStorageManager()
  const audioId = suuid.generate()
  const fPath = audio.path
  const contentType = audio.mimetype
  // TODO: 後面要檢查 audio_id 不能重複
  await sm.upload(audioId, fPath, {
    contentType
  })
  if (await rep.checkDapConvMessageExists(messageId)) {
    await rep.updateDapConvMessage(messageId, { stt_audio_id: `${audioId}` })
    return {
      audio_id: audioId
    }
  } else {
    throw new NotFoundError('DapConvMessage not found')
  }
}

function getSTTStorageManager() {
  if (!sttSM) {
    sttSM = new StorageManager('voiss-dap', {
      use: 'default',
      filePrefix: 'dap/stt_auto'
    })
  }

  return sttSM
}
