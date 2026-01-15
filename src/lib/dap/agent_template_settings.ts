import { getKnex } from '@/db'

type TemplateSettingItem = {
  template_id: string
  name: string
  data: any
  created_at: string
  updated_at: string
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


function mergeSettingItems(items: Array<{ name: string; data: any }>): Record<string, any> {
  const merged: Record<string, any> = {}
  for (const item of items) {
    merged[item.name] = item.data
  }
  return merged
}
