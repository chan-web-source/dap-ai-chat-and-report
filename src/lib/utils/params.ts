/*
  參數處理相關
*/

export function requireParams(target: any, keys: string[]) {
  if (!target) {
    return false
  }
  for (const key of keys) {
    if (!target[key]) {
      return false
    }
  }
  return true
}
