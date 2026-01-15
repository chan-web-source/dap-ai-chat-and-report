import type { Readable, Writable } from 'stream'

export function waitStreamEnd(stream: Readable) {
  return new Promise((resolve, reject) => {
    stream.on('error', reject)
    stream.on('end', resolve)
  })
}
export function waitStreamFinish(stream: Writable) {
  return new Promise((resolve, reject) => {
    stream.on('error', reject)
    stream.on('finish', resolve)
  })
}
export function waitStreamPipe(input: Readable, output: Writable) {
  return new Promise((resolve, reject) => {
    input.on('error', reject)
    output.on('error', reject)
    output.on('finish', resolve)
    input.pipe(output)
  })
}
