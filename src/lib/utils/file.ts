import fs from 'fs-extra'
import path from 'path'
import moment from 'moment'
import suuid from 'short-uuid'

/**
 * @version 1.0.0
 */
/**
 * @param fpath
 * @returns
 */
export function parsePath(fpath: string = '') {
  const basename = path.basename(fpath)
  const dirname = path.dirname(fpath)
  const pp = {
    /** 回傳對應的完整 path */
    resolve() {
      return path.resolve(pp.path).replace(/\\/g, '/')
    },
    /** 回傳相對於 cwd 的 path */
    relative() {
      return path.relative(pp.cwd, pp.path).replace(/\\/g, '/')
    },
    clone() {
      return parsePath(pp.path)
    },
    set path(v) {
      const parsed = parsePath(v)
      pp.cwd = parsed.cwd
      pp.dir = parsed.dir
      pp.name = parsed.name
      pp.ext = parsed.ext
    },
    get path() {
      return path.join(pp.dir, `${pp.name}${pp.ext ? `.${pp.ext}` : ''}`)
    },
    updatePath(s: string) {
      // use setter
      pp.path = s
      return pp
    },
    updateCwd(s: string) {
      pp.cwd = s
      return pp
    },
    updateName(s: string) {
      pp.name = s
      return pp
    },
    updateDir(s: string) {
      pp.dir = s
      return pp
    },
    updateExt(s: string) {
      pp.ext = s
      return pp
    },
    cwd: process.cwd().replace(/\\/g, '/'),
    dir: !dirname || dirname === '.' ? '' : dirname,
    name: !basename || basename === '.' ? '' : basename,
    ext: path.extname(fpath).replace(/^\./, '')
  }
  return pp
}

export function checkFileSync(filepath: string) {
  try {
    const stat = fs.statSync(filepath)
    return handleStat(stat)
  } catch (e) {
    if (e.code === 'ENOENT') {
      return null
    }
    throw e
  }
}

export async function checkFile(filepath: string) {
  try {
    const stat = await fs.stat(filepath)
    return handleStat(stat)
  } catch (e) {
    if (e.code === 'ENOENT') {
      return null
    }
    throw e
  }
}

export function getTmpFilePath(prefix = 'tmp-', suffix = ''): string {
  let path = ''
  const getNewPath = () => {
    const name = moment().utcOffset(8).format('YYYYMMDD-HHmmss') + suuid.generate().slice(0, 4)
    fs.mkdirsSync('local/tmp')
    return `local/tmp/${prefix}${name}${suffix}`
  }
  for (let attempt = 0; attempt < 10; attempt++) {
    path = getNewPath()
    if (!fs.existsSync(path)) {
      return path
    }
  }
  throw new Error('無法取得暫存檔案路徑，請稍後再試')
}

function handleStat(stat: Awaited<ReturnType<typeof fs.stat>>) {
  if (stat.isFile()) {
    return 'file'
  }
  if (stat.isDirectory()) {
    return 'dir'
  }
  return 'other'
}
