import suuid from 'short-uuid'
import { StorageManager } from '@/lib/gcp/storage-manager'
import { NotFoundError } from '@/lib/errors'
import * as rep from './repository'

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
