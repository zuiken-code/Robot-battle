# 戦闘効果音

16 種類のイベント音に、自機の速度と必殺技に連動するエンジン音、風圧、放電音を重ねます。機体から音源までの距離と左右の位置を反映し、ステージごとに残響量を変えます。

## Stable Audio 3 で効果音を作る

ゲームの再生には API キーが不要です。生成済みの MP3 がある音だけを差し替え、残りはブラウザ内で合成します。

1. プロジェクトのルートで `node scripts/audio/stable-audio.mjs` を実行すると、音名とプロンプトを通信なしで一覧表示します。
2. [Stability AI の公式画面](https://platform.stability.ai/playground)でクレジットを確認し、生成に使う端末だけで環境変数 `STABILITY_API_KEY` を設定してください。キーをソースコードやブラウザ向け環境変数に書き込まないでください。
3. 生成するときに限り、以下のコマンドを実行します。成功した生成は API クレジットを消費します。

```powershell
node scripts/audio/stable-audio.mjs --generate shot missile detonate
```

全 16 種を対象にする場合は音名の代わりに `--all` を使います。すでに生成したファイルは維持されます。

手持ちの音源を使う場合は、たとえば `src/audio/samples/shot.mp3` に保存します。先頭の静音部分と音量は読み込み時に調整します。

`npm run build` で MP3 を含むゲームを生成します。ブラウザから音声生成サービスへ接続する処理はありません。
