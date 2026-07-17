# Amazon 商品画像 自動補正ツール

Node.js + **@imgly/background-removal-node**（AI 背景除去）+ **sharp** で、商品画像を Amazon メイン画像向けに自動補正する Web アプリです。

---

## 1. 実装方針の要約

| 方針 | 内容 |
|------|------|
| 背景除去 | **AI 前景抽出**（`@imgly/background-removal-node`）。sharp の `trim()` は背景除去の主処理に使わない |
| 後処理 | sharp: 透過余白整理 → 85% resize → 白キャンバス合成 → 色味補正 |
| 差し替え | `server/src/bgRemoval/` の `BackgroundRemover` インターフェースで他手段へ交換可能 |
| 85% ルール | キャンバス一辺の 85% 以内に `fit: 'inside'` で収め、中央配置 |
| 拡大 | `withoutEnlargement: false` + `kernel: lanczos3`（AI 超解像ではない） |
| 色補正 | 白背景合成後に軽い `modulate` / `gamma` / `sharpen` |
| UI | React + Redux。D&D、一覧、モーダル、全選択/解除、個別DL、ZIP |
| 入力 | スクリーンショットではなく、可能なら**元の商品写真**を使用 |

---

## 2. ディレクトリ構成

```
img-product-1/
├── package.json              # フロント + サーバー依存を一元管理
├── vite.config.ts            # /api プロキシ
├── index.html
├── dist/                     # フロントビルド成果物（本番配信）
├── server/
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts          # Express API
│       ├── amazonImage.ts    # 全体パイプライン（AI除去 + sharp）
│       ├── filename.ts       # 日時付きファイル名
│       └── bgRemoval/        # 背景除去（差し替え可能）
│           ├── types.ts      # BackgroundRemover インターフェース
│           ├── imglyRemover.ts
│           └── index.ts      # プロバイダ解決
└── src/                      # React フロント
    ├── App.tsx
    ├── components/
    ├── hooks/
    ├── store/
    ├── utils/
    └── types/
```

---

## 3. 起動方法

```bash
npm install
npm run dev          # API :3001 + Vite :5173
```

本番:

```bash
npm run build
npm start            # Express が dist を配信 + /api
```

環境変数:

| 変数 | 説明 |
|------|------|
| `PORT` | API ポート（既定 3001） |
| `NODE_ENV=production` | 静的配信 ON |
| `CORS_ORIGIN` | カンマ区切りオリジン（任意） |

---

## 4–7. 主要コードの場所

| # | 内容 | パス |
|---|------|------|
| 4 | フロントエンド | `src/` |
| 5 | バックエンド API | `server/src/index.ts` |
| 6 | sharp 画像処理 | `server/src/amazonImage.ts` |
| 7 | ZIP DL | `src/hooks/useZipDownload.ts` |
| 7 | ファイル名生成 | `server/src/filename.ts`, `src/utils/format.ts` |

### 処理フロー（`makeAmazonMainImage`）

1. `rotate()` — EXIF 回転  
2. **AI 背景除去**（`@imgly/background-removal-node`）→ 透過 PNG  
3. **輪郭クリーンアップ**（薄いアルファ除去・白マット色復元・灰/白フチ抑制）  
4. 透過余白の `trim` → **実サイズ取得**  
5. **長辺 = キャンバス × 0.85** になるよう明示リサイズ（lanczos3）  
6. 色味補正は**商品レイヤのみ**（`normalise` / `modulate` / `gamma` / `sharpen`）  
7. **#FFFFFF** キャンバス中央 `composite`  
8. 純白固定パス + JPEG（`chromaSubsampling: '4:4:4'`）または PNG  

環境変数:

| 変数 | 説明 |
|------|------|
| `BG_REMOVAL_PROVIDER` | 既定 `imgly`（将来他プロバイダを追加） |
| `BG_REMOVAL_MODEL` | `small` \| `medium`（既定 medium） |
| `BG_REMOVAL_DEBUG` | `1` で詳細ログ |
| `SAVE_INTERMEDIATES=1` または `DEBUG_AMAZON_IMAGE=1` | 中間 PNG/JPEG を `.debug/amazon-pipeline/` に保存（開発用） |

### ファイル名

- 処理後: `YYYYMMDD_HHMMSS_元ファイル名.jpg`  
- 重複時: `YYYYMMDD_HHMMSS_123_元ファイル名.jpg`  
- ZIP: `images_YYYYMMDD_HHMMSS.zip`  
- ZIP 内エントリも同じ命名規則（サーバー生成の `outputName` を優先）

---

## 8. エラーハンドリング方針

| ケース | 挙動 |
|--------|------|
| 非画像ファイル | フロントで除外 + トースト / サーバー multer で拒否 |
| 1枚の sharp 失敗 | その画像のみ `success: false`、他は継続 |
| アップロード全体失敗 | トースト + 当該バッチをエラー表示 |
| ZIP 失敗 | トースト + `console.error` |
| 極小画像 | 処理継続・Lanczos3 で拡大 |
| trim 失敗（全面同色等） | trim なしで継続 |

---

## 9. デプロイしやすい構成への配慮

- **単一 Node プロセス**: 本番は `npm run build && npm start` で API + SPA  
- **依存は root に集約**: 1 回の `npm install`  
- **メモリアップロード**: multer memoryStorage（コンテナ向き。大規模時は disk + 一時掃除へ拡張）  
- **上限**: 50 ファイル / 1 枚 25MB / 合計 100MB  
- **ヘルスチェック**: `GET /api/health`  
- **プロキシ不要な本番構成**: 同一オリジンで `/api` と静的ファイル

Docker 例:

```dockerfile
FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y libvips-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production PORT=3001
EXPOSE 3001
CMD ["npm", "start"]
```

---

## 10. 背景除去エンジンの差し替えポイント

AI 背景除去は既に導入済み。精度不足時（白い商品・細い持ち手など）は次で差し替え可能です。

1. **`server/src/bgRemoval/types.ts`**  
   - `BackgroundRemover` を実装した新クラスを追加（例: `RembgRemover`）

2. **`server/src/bgRemoval/index.ts`**  
   - `BgRemovalProviderId` と `getBackgroundRemover()` の switch を拡張  
   - `BG_REMOVAL_PROVIDER=rembg` などで切替

3. **`amazonImage.ts` は触らない**  
   - 切り出し結果は「透過 PNG」であれば後段（85%・白背景・色補正）はそのまま

4. **非同期ジョブ化（大量処理時）**  
   - AI は重いので `POST /api/jobs` → ポーリング / WebSocket を検討

5. **入力品質**  
   - スクリーンショットより元画像を使う  
   - 解像度が極端に低いと切り抜き・拡大とも限界あり

---

## UI 機能チェックリスト

- [x] D&D / 複数アップロード  
- [x] 処理済みサムネ一覧（チェック・個別 DL・ファイル名・ステータス）  
- [x] モーダル拡大 + DL  
- [x] 全選択 / 全解除  
- [x] 選択 ZIP（`images_YYYYMMDD_HHMMSS.zip`）  
- [x] JPEG / PNG 出力選択  
- [x] キャンバスサイズ選択（1500 / 2000 / 3000）

---

## API

### `POST /api/process`

`multipart/form-data`

| フィールド | 説明 |
|------------|------|
| `images` | 画像ファイル（複数） |
| `clientIds` | JSON 配列（フロントの id 対応） |
| `format` | `jpeg` \| `png` |
| `canvasSize` | 既定 2000 |
| `objectRatio` | 既定 0.85 |

レスポンス: `{ results: [...], summary: {...} }`  
成功時 `data` は base64、`outputName` は日時付きファイル名。
