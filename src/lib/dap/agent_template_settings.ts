import { getKnex } from '@/db'

type TemplateSettingItem = {
  template_id: string
  name: string
  data: any
  created_at: string
  updated_at: string
}

export async function updateTemplateSettings(
  templateId: string,
  settings: Record<string, any>
): Promise<boolean> {
  const knex = getKnex()

  if (Array.isArray(settings)) {
    throw new Error('Settings must be an object, not an array.')
  }
  if (!templateId) {
    throw new Error('Aemplate ID is required to update settings.')
  }
  if (!settings || Object.keys(settings).length === 0) {
    return false
  }

  const existing = await knex('dap_agent_template').where({ id: templateId }).select(['id']).first()

  if (existing) {
    const patchs = Object.entries(settings).map(([name, value]) => {
      if (value === undefined) {
        return { action: '' }
      }
      if (value !== null || value !== '') {
        return {
          action: 'insert',
          data: {
            template_id: templateId,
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
      await knex('dap_agent_template_setting')
        .insert(insertPatches)
        .onConflict(['template_id', 'name'])
        .merge(['data', 'updated_at'])
    }
    if (deletePatches.length > 0) {
      // delete
      await knex('dap_agent_template_setting')
        .where('template_id', templateId)
        .whereIn(
          'name',
          deletePatches.map((d) => d.name)
        )
        .delete()
    }
  } else {
    throw new Error(`Template settings for templateId ${templateId} not found.`)
  }
}

type loadAgentSettingsOptions = {
  names?: string[]
}

export async function loadTemplateSettings(
  templateId: string,
  opts: loadAgentSettingsOptions = {}
): Promise<Record<string, any>> {
  const knex = getKnex()
  const builder = knex('dap_agent_template_setting').where({ template_id: templateId })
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
        const query = knex('dap_agent_template_setting')
          .distinct('name')
          .where('template_id', templateId)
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

export async function getTemplateSetting(templateId: string, name: string) {
  const knex = getKnex()
  const setting = await knex('dap_agent_template_setting').where({ template_id: templateId, name }).first()
  return (setting || null) as TemplateSettingItem | null
}

function mergeSettingItems(items: Array<{ name: string; data: any }>): Record<string, any> {
  const merged: Record<string, any> = {}
  for (const item of items) {
    merged[item.name] = item.data
  }
  return merged
}
