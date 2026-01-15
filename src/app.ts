import './pre'
import bodyParser from 'body-parser'
import express from 'express'
import { expressErrorHandler } from '@/lib/utils'
import chalk from 'chalk'
import router from './router'

const port = process.env.PORT || 3000

/**
 * 信任的 proxy ip
 */
const trustProxy = []

export async function createApp() {
  const app = express()
  /*
    loopback - 127.0.0.1/8、::1/128
    linklocal - 169.254.0.0/16、fe80::/10
    uniquelocal - 10.0.0.0/8、172.16.0.0/12、192.168.0.0/16、fc00::/7
  */
  app.set('trust proxy', [
    'loopback',
    'linklocal',
    'uniquelocal',
    ...trustProxy
  ])
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    // TODO 補上 nginx 不能送 x-forwarded-proto 的方案
    // 如果是反向代理 && trust proxy 就自動當作 https
    const rev = req.headers['x-forwarded-for']
    // console.log('check', req.headers['x-forwarded-for'], req.ip, req.headers['x-forwarded-for'] === req.ip)
    if (rev && req.headers['x-forwarded-for'] === req.ip) {
      req.headers['x-forwarded-proto'] = 'https'
    }
    next()
  })
  app.use(
    bodyParser.json({
      limit: '10mb'
    })
  )
  app.use(
    bodyParser.urlencoded({
      extended: true
    })
  )

  app.use((req, res, next) => {
    const date = new Date().toISOString()
    console.log(`[${date}]`, chalk.green(req.method), req.url)
    next()
  })
  app.use(router)
  app.get('/', (req, res) => {
    res.send('OK')
  })
  app.use(expressErrorHandler)
  return app
}

if (require.main === module) {
  console.log('[service] * ready')
  createApp()
    .then((app) => {
      app.listen(port, () => {
        console.log(
          '[service] NODE_ENV',
          process.env.NODE_ENV === 'production' ? 'production' : 'development'
        )
        console.log(`[service] started on port(${port})`)
      })
    })
    .catch((e) => {
      if (e.response) {
        console.error({
          message: e.message,
          resData: e.response.data
        })
      } else {
        console.error(e.stack)
      }
    })
}
