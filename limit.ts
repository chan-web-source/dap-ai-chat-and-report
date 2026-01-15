import { getKnex } from '@/db'

type DapLimit = {
  id: string
  name: string
  value: number
  unit_name: string
  description?: string | null
  created_at: Date
  updated_at: Date
}

/**
 *
 * @param name 要找的限制名稱，可使用 `.` 分隔的命名空間格式，例如 `user.agent_count`，且支援 user.* 來取得所有使用者相關的限制。
 * @returns
 */

export async function getLimitsByName(name: string) {
  const knex = getKnex()
  const getNameCondition = (name: string) => {
    name = name.trim()
    if (name.endsWith('.*')) {
      // 確保前面不能有多餘的 wildcard
      if (name.slice(0, -2).includes('*')) {
        throw new Error('Invalid limit name pattern')
      }
      return {
        type: 'like',
        value: name.replace('*', '%')
      }
    } else {
      return {
        type: 'equal',
        value: name
      }
    }
  }
  if (!name || name.length === 0) {
    throw new Error('Limit name cannot be empty')
  }
  const nameCondition = getNameCondition(name)

  const builder = knex<DapLimit>('dap_limit').select('*')
  if (nameCondition.type === 'like') {
    builder.where('name', 'like', nameCondition.value)
  } else {
    builder.where('name', nameCondition.value)
  }
  const limitItems = await builder

  return limitItems
}

/**
 *
 * @param value
 * @param limitName
 * @param limitValue
 * @param unitName
 * @returns 回傳距離限制剩餘的數值
 */
export function checkLimit(value: number, limitName: string, limitValue: number, unitName: string) {
  if (unitName === 'count') {
    return {
      value: limitValue - value
    }
  }
  throw new Error(`Unsupported unit name: ${unitName}`)
}
