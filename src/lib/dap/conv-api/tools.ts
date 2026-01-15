export async function retryOnConflict<T>(operation: () => Promise<T>, maxRetries = 3): Promise<T> {
  let attempt = 0
  while (attempt < maxRetries) {
    try {
      return await operation()
    } catch (error: any) {
      if (
        error.code === 'SQLITE_BUSY' ||
        error.code === 'ER_LOCK_DEADLOCK' ||
        error.code === '40P01'
      ) {
        if (attempt < maxRetries) {
          attempt++
          // 等待一段時間後重試，避免立即衝突
          const backoffTime = attempt * 100 // 毫秒
          await new Promise((resolve) => setTimeout(resolve, backoffTime))
          continue
        }
      }
      throw error
    }
  }
}
