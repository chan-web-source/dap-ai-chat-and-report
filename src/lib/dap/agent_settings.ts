import { getKnex } from '@/db'

type AgentSettingItem = {
  agent_id: string
  name: string
  data: any
  created_at: string
  updated_at: string
}

export async function updateAgentSettings(
  agentId: string,
  settings: Record<string, any>
): Promise<boolean> {
  const knex = getKnex()

  if (Array.isArray(settings)) {
    throw new Error('Settings must be an object, not an array.')
  }
  if (!agentId) {
    throw new Error('Agent ID is required to update settings.')
  }
  if (!settings || Object.keys(settings).length === 0) {
    return false
  }

  const existing = await knex('dap_agent').where({ id: agentId }).first()

  if (existing) {
    const patchs = Object.entries(settings).map(([name, value]) => {
      if (value === undefined) {
        return { action: '' }
      }
      if (value !== null || value !== '') {
        return {
          action: 'insert',
          data: {
            agent_id: agentId,
            name,
            data: JSON.stringify(value),
            updated_at: knex.fn.now()
          }
        }
      } else {
        // 如果值為空，則移除對應的 setting item
        return {
          action: 'delete',
          data: {
            name
          }
        }
      }
    })
    const insertPatches = patchs.filter((item) => item.action === 'insert').map((d) => d.data)
    const deletePatches = patchs.filter((item) => item.action === 'delete').map((d) => d.data)
    // console.log('DDD', {
    //   agentId,
    //   insertPatches,
    //   deletePatches
    // })
    if (insertPatches.length > 0) {
      // insert or update
      await knex('dap_agent_setting')
        .insert(insertPatches)
        .onConflict(['agent_id', 'name'])
        .merge(['data', 'updated_at'])
    }
    if (deletePatches.length > 0) {
      // delete
      await knex('dap_agent_setting')
        .where('agent_id', agentId)
        .whereIn(
          'name',
          deletePatches.map((d) => d.name)
        )
        .delete()
    }
  } else {
    throw new Error(`Agent settings for agentId ${agentId} not found.`)
  }
}

type loadAgentSettingsOptions = {
  names?: string[]
}

export async function loadAgentSettings(
  agentId: string,
  opts: loadAgentSettingsOptions = {}
): Promise<Record<string, any>> {
  const knex = getKnex()
  const builder = knex('dap_agent_setting').where({ agent_id: agentId })
  if (opts.names) {
    // 分離特定的條件選項
    const set = new Set<string>()
    const add = (...names: string[]) => {
      names.forEach((name) => set.add(name))
    }
    // 僅限 * 結尾的條件
    // e.g. abc/*, def/**
    const likeConditions = opts.names.filter((name) => name.match(/\*$/))
    add(...likeConditions)
    const likeNames = []
    if (likeConditions.length > 0) {
      for (const name of likeConditions) {
        const query = knex('dap_agent_setting')
          .distinct('name')
          .where('agent_id', agentId)
          .where('name', 'like', name.replace(/\*$/, '%'))
        // console.log('query:', query.toString())
        const nNames = await query
          .then((rows) => {
            return rows.map((row) => row.name)
          })
        likeNames.push(...nNames)
      }
    }

    // 處理剩餘的所有條件
    const normalConditions = opts.names.filter((name) => !set.has(name))
    const nameLise = [...normalConditions, ...likeNames]
    if (nameLise.length > 0) {
      builder.whereIn('name', nameLise)
    }
  }
  const settings = await builder
  const results = mergeSettingItems(settings)
  return results
}

export async function getAgentSetting(agentId: string, name: string) {
  const knex = getKnex()
  const setting = await knex('dap_agent_setting').where({ agent_id: agentId, name }).first()
  return (setting || null) as AgentSettingItem | null
}

function mergeSettingItems(items: Array<{ name: string; data: any }>): Record<string, any> {
  const merged: Record<string, any> = {}
  for (const item of items) {
    merged[item.name] = item.data
  }
  return merged
}
