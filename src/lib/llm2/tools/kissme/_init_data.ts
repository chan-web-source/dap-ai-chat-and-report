import Papa from 'papaparse'
import path from 'path'
import fs from 'fs-extra'
import _ from 'lodash'

/*
  原始資料表格：https://docs.google.com/spreadsheets/d/1LS0Ppm0sngIcewxqwyih_TZhqe1ecSKK3OyfKS5_TNU

  要手動下載並保存成對應名稱

  產品的要看"產品資訊"然後只抓品項, 價格以下的內容，上半的表格只是描述不用管
  櫃點的要看"實際匯入櫃點資料"的內容，不過要注意把官方網站那行砍掉

  處理資料用的腳本
  直接移動出去然後直接執行即可
  `tsx ./_init_data.ts`
*/

const productTsvFile = 'local/kissme/kissme_datas.tsv'
const locationTsvFile = 'local/kissme/kissme_locations.tsv'
const saveDir = 'local/kissme'
run().catch((err) => {
  console.error('Error during initialization:', err)
  process.exit(1)
})

async function readTSV(filePath: string) {
  const content = await fs.readFile(filePath, 'utf8')
  const result = Papa.parse<string[]>(content, {
    header: false,
    delimiter: '\t',
    skipEmptyLines: true
  })
  return result.data
}

async function handleProducts(tsvFile: string) {
  if (!fs.existsSync(tsvFile)) {
    console.log(`Product TSV 不存在: ${tsvFile}`)
    return
  }
  await readTSV(tsvFile).then((datas) => {
    console.log('handleProducts', datas.length - 1)
    // merge by name
    type Product = {
      name: string
      keywords: string[]
      // 品項
      categories: Array<{ price: string; size: string }>
      description: string
      salesPitch: string
      popMax: string
      popMin: string
      maxT: string
      minT: string
      skinType: string[]
      skinState: string[]
      ingredients: string[]
      url: string
    }
    const products = datas.slice(1).map((data) => {
      // name, 價格, 容量, 成分, url, keywords, 產品特色,
      // 產品話術(給使用者看的), 適合濕度範圍(最低), 適合濕度範圍(最高), 適合溫度範圍(最低), 適合溫度範圍(最高), 適合膚質, 護養建議
      const [
        name,
        // 品項 = price + size 的組合
        price,
        size,
        ingredients, // 成分
        url,
        keywords, // 品類
        description, // 產品特色(給AI訓練的)
        salesPitch, // 產品話術(給使用者看的)
        popMin,
        popMax,
        maxT,
        minT,
        skinType,
        skinState
      ] = data
      return {
        name,
        keywords: keywords
          .split(/[,，、]/)
          .map((k) => k.trim())
          .filter((k) => k),
        categories: [{ price, size }],
        ingredients: ingredients
          .split(/[,，、]/)
          .map((i) => i.trim())
          .filter((i) => i),
        url,
        description,
        salesPitch,
        popMin,
        popMax,
        maxT,
        minT,
        skinType: [skinType],
        skinState: [skinState]
      } as Product
    })
    // 根據名稱合併部分屬性
    const prodMap = new Map<string, Product>()
    const perseName = (key: string) => {
      return key.replace(/\s+/g, '').toLowerCase()
    }

    for (const product of products) {
      // 使用名稱作為 key
      const key = perseName(product.name)
      // 如果名稱已經存在，則合併
      const existing = prodMap.get(key)
      if (existing) {
        existing.categories.push(...product.categories)
        existing.skinType.push(...product.skinType)
        existing.skinState.push(...product.skinState)
        // 新屬性合併加入在此...
      } else {
        prodMap.set(key, product)
      }
    }
    for (const [key, product] of prodMap.entries()) {
      prodMap.set(key, {
        ...product,
        categories: _.uniqBy(product.categories, (c) => `${c.price.trim()}-${c.size.trim()}`),
        skinType: _.uniq(product.skinType.filter((d) => d)),
        skinState: _.uniq(product.skinState.filter((d) => d))
        // 新屬性合併加入在此...
      })
    }
    const saveTo = path.join(saveDir, 'kissme_products.json')
    console.log(`Saving products to ${saveTo}...`)
    fs.writeJSONSync(saveTo, [...prodMap.values()], { spaces: 2 })
  })
}

async function handleLocations(tsvFile: string) {
  if (!fs.existsSync(tsvFile)) {
    console.log(`Location TSV 不存在: ${tsvFile}`)
    return
  }
  await readTSV(tsvFile).then((datas) => {
    console.log('handleLocations', datas.length - 1)
    type SalesLocation = {
      name: string
      city: string
      location: string
      address: string
      openingHours: string
      comment: string
    }
    const locations = datas.slice(1).map((data) => {
      // 櫃點名稱, 縣市, 區域, 門市地址, 上班時間, 備註
      const [name, city, location, address, openingHours, comment] = data
      return {
        name,
        city,
        location,
        address,
        openingHours,
        comment
      } as SalesLocation
    })
    const saveTo = path.join(saveDir, 'kissme_locations.json')
    console.log(`Saving locations to ${saveTo}...`)
    fs.writeJSONSync(saveTo, locations, { spaces: 2 })
  })
}

async function run() {
  await handleProducts(productTsvFile)
  await handleLocations(locationTsvFile)
  console.log('Data initialization completed.')
}
