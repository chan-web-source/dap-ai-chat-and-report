declare global {
  namespace Express {
    interface Request {
      jwt?: Awaited<ReturnType<typeof import('@/lib/jwt').verifyToken>>
    }
    interface Response {
      sse?: (event: string, data: string | object) => void
    }
  }
}
export {}
