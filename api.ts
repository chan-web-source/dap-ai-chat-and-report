import { getAgent } from './agent'
import { loadAgentSettings } from './agent_settings'
import { loadTemplateSettings } from './agent_template_settings'

export * from './agent'
export * from './agent_settings'
export * from './agent_template'
export * from './agent_template_settings'

export async function getMixedSettings(agentId: string) {
  const agentSettings = await loadAgentSettings(agentId)
  const agent = await getAgent(agentId)
  const templateSettings = await loadTemplateSettings(agent.templateId)
  return { ...agentSettings, ...templateSettings }
}
