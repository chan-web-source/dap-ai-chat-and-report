declare global {
  namespace Express {
    interface Response {
      sse?: (event: string, data: string | object) => void
    }
  }
}
export {}
