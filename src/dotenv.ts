/* eslint-disable no-console */
import * as fs from 'fs-extra'
// const fs = require('fs')
const dotenv = require('dotenv')
const env =
  (process.env.NODE_ENV || '').toLowerCase() === 'production'
    ? 'production'
    : 'development'
process.env.NODE_ENV = env
console.log('env', env)
if (fs.existsSync('.env')) {
  console.log('load env file: .env')
  const conf = dotenv.parse(fs.readFileSync('.env'))
  for (const key of Object.keys(conf)) {
    process.env[key] = conf[key]
  }
}
if (env) {
  const fpath = `.env.${env}`
  if (fs.existsSync(fpath)) {
    console.log(`load env file: ${fpath}`)
    const conf = dotenv.parse(fs.readFileSync(fpath))
    for (const key of Object.keys(conf)) {
      process.env[key] = conf[key]
    }
  }
}
if (process.env.DEBUG) {
  console.log(`DEBUG: ${process.env.DEBUG}`)
}
