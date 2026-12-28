# Audit Science Global Viewer — GitHub Pages / Cloudflare Pages

非公式の多言語閲覧用ミラー。Cloudflare Pages Functions（Advanced Mode、JavaScript ES Modules）で動作し、APIキー、DB、KV、Workers AIは不要です。デフォルトは日本語です。

## GitHub Pages

このリポジトリのルートをGitHub Pagesで配信してください。初期画面は `index.html`、6言語のUIとルーティングは `pages/app.js`、データは `pages/data.json` です。GitHub Pagesにはサーバー機能がないため、原サイトの公開メタデータのスナップショットを使います。保存件数と更新日時を画面上に明示し、保存範囲だけをブラウザで検索・絞り込みます。本文・画像を転載せず、全件検索・詳細な根拠は原サイトへのリンク。Cloudflare版は従来どおりライブAPI方式です。

公開先: https://auditsciencemirror.hisiragi.site/

## Cloudflare Pagesへのデプロイ

### スマホ・ブラウザから直接アップロード（ビルド不要）

配布している `Audit-Science-Cloudflare-Pages-Upload.zip` は **すでにビルド済み** です。Cloudflare Dashboard → Workers & Pages → Pagesの作成 → Direct Upload / Drag and drop → ZIPをそのまま指定してデプロイします。ZIP直下に `_worker.js` (Pages Functions Advanced Mode) と `_routes.json` があるため、通常の静的ファイルのアップロードでもサーバー側機能を保持できます。Functionsディレクトリをアップロードする方法とは異なります。

### GitHubからCloudflare Pagesに自動デプロイ

このソースZIPを展開してリポジトリのルートに配置し、PagesのGit連携で設定します。

| 設定 | 値 |
|---|---|
| フレームワークプリセット | None |
| ルートディレクトリ | リポジトリルート |
| ビルドコマンド | npm run build |
| ビルド出力ディレクトリ | dist |
| Node.js | 22以上 |

CLIで使う場合:

```sh
npm ci
npm test
npm run build
npx wrangler login
npx wrangler pages project create audit-science-multilingual
npm run deploy
```

既存のPagesプロジェクトを使う場合、wrangler.jsoncのnameをそのプロジェクト名に合わせます。GitHub Pages単体では上記の静的スナップショット版を利用できます。ライブAPI取得・SSRにはCloudflare Pages Functionsが必要です。

実際のアカウントへの公開デプロイは未実施です。公開時に上流API利用条件を確認してください。

公式手順: https://developers.cloudflare.com/pages/get-started/direct-upload/
Advanced mode: https://developers.cloudflare.com/pages/functions/advanced-mode/
Build configuration: https://developers.cloudflare.com/pages/configuration/build-configuration/

## 対応機能

| URL | 内容 |
|---|---|
| / | /ja/ にリダイレクト |
| /ja/ | 実データに基づく概要・監査件数・指摘一覧 |
| /ja/findings | 論文名・DOI・原語キーワード検索、分野・学術誌・分類・重要度・影響グレードによる絞り込み、並び替えとページネーション |
| /ja/finding/ID | 指摘の構造化されたメタデータ、原サイトの判定、レビューの判定、原文・DOIリンク |
| /ja/paper/PMC番号 | 論文メタデータ、原文と主要指摘 |
| /ja/scorecard | 学術誌別統計 |
| /ja/pipeline | 原サイトが公開している進行状況。上流が利用不能のときはエラーを表示 |
| /ja/methodology | 監査方法の概要・原サイトの方法へのリンク |

言語: ja / en / zh（簡体字）/ ko / es / fr。ヘッダーから切り替え可。画面・主要分類・操作を翻訳しています。論文名、誌名、未登録の研究分野、元の詳細な説明・証拠は原語のままです。全文の自動翻訳や原レポート・画像の転載ではありません。日本語検索の場合は日本語の分類フィルターを使い、論文自由検索は原文キーワード/DOIを入力してください。

## データ・権利・運用

- データ源: https://audit.science/ の公開されている読み取り用RPC。上流のAPIは独立したサービスであり、予告なく変更・停止することがあります。
- API仕様・実装参照: https://github.com/marcusbuffett/science-audit （MITライセンス、Marcus Buffett）。
- 上流プロジェクトのソフトウェアのMITライセンスは、すべての監査レポート・論文画像・説明文の再転載許諾を意味しません。この実装は新規に作成した画面で、公開APIから数値・分類・識別子・論文書誌・判定など必要な項目だけを取り出し、詳細な証拠やレポート本文を転載しません。原サイトの内容・判定を独立した科学的結論として認定しません。
- 非公式と明記し、noindexとrobots.txtを設定しています。公開前に原サイト運営者・利用条件をご確認ください。高トラフィックを見込む場合、API利用について運営者と相談してください。
- WorkerはGET/HEADのみ。固定の公開RPCメソッド、固定オリジンのみ。第三者URLのプロキシ、書き込み、登録・ログイン・Cookie転送・アナリティクスなし。
- 検索語のみユーザーの操作に応じ上流へ送信されます。入力内容に機密情報を含めないでください。パラメータは制限し、HTMLをエスケープします。検索結果はキャッシュしません。クエリなしの公開集計と既定一覧のみ、Cache APIで最大5分（pipelineは60秒）キャッシュします。障害時は偽の数字を表示せず、取得不能を明示します。
- APIキー不要ですが、Workers自体の無料枠・制限は利用アカウントに依存します。

## 検証 (2026-12-28)

Pages版ではソースとアップロード用単一バンドルの両方に同じ16テストを実行し、各16/16合格。ビルド済み `dist/_worker.js`、`_routes.json`、`index.html`、`robots.txt` のZIPを生成して確認しました。レスポンス処理は既存Workers版と同じ。以下は元Workers版の検証記録です。

- Nodeテスト: 16/16合格。6言語、検索フィルター、ページネーション、詳細、原文リンク、スコアカード、上流エラー、エスケープ、不正パスとPOSTを検証。
- Wrangler 4.177.0: `wrangler deploy --dry-run` 成功（バンドル約57 KiB、gzip約19 KiB、バインディングなし）。
- 実際の公開API: overview、findings.list、filters.options、findings.get、papers.get、analytics.scorecardの取得を確認。Workerのルーティングを直接呼び出した実データ検証で日本語トップ、英語検索（glucaric）、中国語指摘詳細、韓国語論文詳細、スペイン語統計がHTTP 200。元サイトの pipeline APIはHTTP 503を返したため、取得失敗表示を確認。
- この作業環境のネットワークインターフェース制限で `wrangler dev` のローカルサーバー起動は失敗（uv_interface_addresses）。Cloudflare本番上の直接動作・公開URLは未確認。

Cloudflare Fetch公式: https://developers.cloudflare.com/workers/runtime-apis/handlers/fetch/
Cache公式: https://developers.cloudflare.com/workers/runtime-apis/cache/

## GitHub Pages 自動更新

`.github/workflows/refresh-pages.yml` はUTC 03/13/23/33/43/53分（10分間隔）に実行する設定です。GitHub Actionsの混雑や上流応答によって遅延・失敗はあり得ます。Settings → Pages → Source: GitHub Actions を選択してください。ワークフローが公開済みスナップショットを取得し、既定の先頭20件・巡回1ページ（最大20件）・集計を更新します。過去分は低負荷で段階的に追加し、全ページの巡回完了時には見つからなくなったものを整理します。学術誌集計は最大6時間に一度。上流取得失敗時は、前回の動作する公開版を残します。データ本文・画像・監査説明文の転載はしません。画面の保存件数と出典・取得日時を優先してください。


2026-12-28補足: ユーザー提供の重複なし4,141件のCSVを索引として使用。仲間のミラー (https://jimoto-llm.org/mirror-audit.science/) の公開メタデータとWayback Machineの保存分を併用します。原サイトと仲間のミラーの更新を並列実行し、取得元と保存日時を記録し、仲間のミラーからは1回最大3ページ（100件ずつ）を段階的に取得します。CSVは取得日時が不明なので論文ID・分類等のみ表示し、判定を推測しません。古い記録は最新の原サイト判定と混同しないよう出典を明示します。
