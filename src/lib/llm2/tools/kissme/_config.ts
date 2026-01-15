import * as newChat from '@/projects/aicoach/new-chat'

export async function getAgentInfo(agentId: string) {
  const settings = await newChat.settings.loadAgentSettings(agentId)

  return {
    settings
  }
}
