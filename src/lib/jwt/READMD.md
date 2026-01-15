
## 基本資訊

### version:
voiss_lib/jwt@1.0.0

last update: 2025-10-24

### 功能說明：
  1. 支援多組 preset 的金鑰管理
  2. 預設使用 RS256 演算法

## 相依套件
基於 jsonwebtoken 

## 功能
- 基於指定的 preset 自動載入對應的 private 或 public key
- 提供 jwt 解碼或是驗證


## 產生 RSA key pair 的流程

1. 產生 2048 位元的私鑰（private key）：
```
openssl genpkey -algorithm RSA -out private.pem -pkeyopt rsa_keygen_bits:2048
```

2. 由私鑰產生公鑰（public key）：
```
openssl rsa -pubout -in private.pem -out public.pem
```

## 如何添加新的 preset

以下 preset 名稱假設為 `example123`
1. 在 presetMap 中添加 `example123` 的一組設定
    類似 `const presetMap = { 'example123': { alg: 'RS256' as const }}`

2. 生成金鑰對並保存至特定目錄
  - 生成金鑰對 (可參考 "產生 RSA key pair 的流程")
  - 目錄預設為：`local/jwt/keys/`
    - 參考：
      - windows : `mkdir local\jwt\keys`
      - linux : `mkdir local/jwt/keys`
  - 將生成的金鑰對放入並命名為 public.pem 和 private.pem
3. 完成

後續使用時只要指定 preset 便會自動套用對應的 key pair
