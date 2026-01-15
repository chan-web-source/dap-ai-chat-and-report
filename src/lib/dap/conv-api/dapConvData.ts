import { getKnex } from '@/db'

export interface DapConvData {
  conv_id: string
  name: string
  data: string
  created_at?: Date
  updated_at?: Date
}

/**
 *
 * @param convId
 * @param name
 * @param data 所有 JSON 允許的類型 (若為 null 代表刪除該資料)
 */
export async function setDapConvData(convId: string, name: string, data: any) {
  const knex = getKnex()
  if (data != null) {
    const mData = {
      conv_id: convId,
      name,
      data: JSON.stringify(data)
    }
    await knex('dap_conv_data').insert(mData).onConflict(['conv_id', 'name']).merge({
      name,
      data: mData.data,
      updated_at: knex.fn.now()
    })
  } else {
    await knex('dap_conv_data').where({ conv_id: convId, name }).del()
  }
}

type SearchDapConvDataOptions = {
  conv_ids?: string[]
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
}

export async function searchDapConvData(opts: SearchDapConvDataOptions): Promise<DapConvData[]> {
  const knex = getKnex()
  const query = knex<DapConvData>('dap_conv_data')
  if (opts.conv_ids) {
    query.whereIn('conv_id', opts.conv_ids)
  }
  if (opts.limit) {
    query.limit(opts.limit)
  }
  if (opts.offset) {
    query.offset(opts.offset)
  }
  return query.orderBy('created_at', opts.order || 'desc')
}
