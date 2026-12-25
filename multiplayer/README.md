# フレンド対戦

[ゲーム本体](https://robot-battle.zuiken.workers.dev/) の「友達と対戦」から「部屋を作る」を選びます。相手には6桁の部屋番号か招待リンクを送ります。リンクを開くと番号が入るので、相手は「入室する」を押してください。部屋番号を知っている人が参加できるため、対戦相手にだけ共有してください。

ホストは戦場を選べます。双方が機体を選んで「準備完了」を押すと出撃し、両方の出撃演出が終わってから3秒後に戦闘が始まります。戦場の変更で準備状態は解除されます。試合は150秒、時間切れは残りHPの割合で判定します。試合中はメニューを開いても時間が進みます。決着後は双方が「再戦」を選ぶと同じ設定で再出撃します。

## 構成

- フロントは既存の GitHub 連携で配信。Vite のビルド時に `VITE_ROOMS_URL` で接続先を指定できます。既定値は `wss://robot-battle-rooms.zuiken.workers.dev` です。
- 対戦サーバーはこのディレクトリからデプロイする独立した Cloudflare Worker です。部屋ごとに SQLite 対応の Durable Object を割り当てます。試合履歴やアカウント情報は保存しません。部屋番号は招待のための一時的な番号です。
- WebSocket で受け取るのは選択や操作の入力です。移動、弾道、HP、勝敗はサーバーが共通の `src/game/match.ts` で計算します。試合中だけ物理演算を秒間90回、状態配信を秒間20回行います。待機中は WebSocket Hibernation を利用します。
- 待機・結果画面は10分、出撃待ちは2分で終了します。試合中に入力の通信が18秒以上途切れた場合も終了します。途中復帰には対応していません。
- 接続元はゲーム本体の workers.dev とループバックに限定しています。独自ドメインを使う際は `worker.ts` の Origin 検査と `src/screens/Online.tsx` の公開先を合わせて更新してください。

## ローカル開発

リポジトリのルートで Node.js と npm を使用します。サーバーはルートの three と TypeScript も参照します。

```powershell
npm ci
npm ci --prefix multiplayer
npm run dev --prefix multiplayer
```

別のターミナルで次を実行します。

```powershell
$env:VITE_ROOMS_URL='ws://127.0.0.1:8787'
npm run dev -- --host 127.0.0.1
```

ゲームをブラウザ2つで開いて試せます。ローカルの Worker が起動中なら次のテストも実行できます。

```powershell
npm run check --prefix multiplayer
npm test --prefix multiplayer
npm run lint
npm run build
```

## 公開

公開ビルドはローカル用の `VITE_ROOMS_URL` を設定していない環境で行います。対戦サーバーや共通の戦闘計算を変えたら、Wrangler でログイン済みの環境で次を実行します。対戦中のデプロイは既存の接続を切断する場合があります。

```powershell
npm run deploy --prefix multiplayer
$env:ROOMS_URL='wss://robot-battle-rooms.zuiken.workers.dev'
npm test --prefix multiplayer
```

公開先のテストは一時的な部屋を作って対戦し、終了時に閉じます。ヘルスチェックは [GET /health](https://robot-battle-rooms.zuiken.workers.dev/health) です。フロントは main への push 後に公開先で確認します。

無料枠には上限があります。利用量は Cloudflare のダッシュボードで、最新の制限は [Durable Objects の料金表](https://developers.cloudflare.com/durable-objects/platform/pricing/) で確認できます。
