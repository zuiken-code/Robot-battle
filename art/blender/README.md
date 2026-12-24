# 自機モデルの編集

Blender 5.3.1 で制作した3機。各ファイルに装甲パーツ、可動点、撮影用のカメラとライトが入っています。

| 機体 | Blender 原本 | ゲーム用 GLB |
| --- | --- | --- |
| VX-01 ヴェスパー | [vesper.blend](scenes/vesper.blend) | [vesper.glb](../../src/model/blender/vesper.glb) |
| AT-07 ストラトス | [stratus.blend](scenes/stratus.blend) | [stratus.glb](../../src/model/blender/stratus.glb) |
| RV-12 レグルス | [regulus.blend](scenes/regulus.blend) | [regulus.glb](../../src/model/blender/regulus.glb) |

## 形を編集したら

1. 対象の .blend を開き、パーツを編集して保存します。機体の向きは Blender の −Y が正面、Z が上です。
2. ルートと関節のエンプティにあるカスタムプロパティ `rig` は同じ名前を維持します。追加する装甲は動かしたいエンプティの直下に置きます。1パーツにつき1つの単色マテリアルを使います。
3. プロジェクト直下で次の例を実行します。機体名を変えるとほかの2機も同様に書き出せます。

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender --background --factory-startup --disable-autoexec 'art/blender/scenes/vesper.blend' --python-exit-code 1 --python 'art/blender/export.py'
npm run build
```

`src/model/pilots.ts` が GLB の同じ関節の装甲をまとめ、`src/game/rig.ts` が飛行、射撃、必殺技の姿勢を制御します。選択画面のサムネイルは `public/portraits/1.png` から `3.png`、機体ビューアの比較用画像は `public/reference/` にあります。戦艦の発進シーケンスは `src/game/launch.ts` にあります。

## 3機の初期形状を再生成する場合のみ

`build.py` は `geometry.py`、`chassis.py`、`arms.py`、`helm.py`、`wings.py` を読み込んで形状を作ります。次の操作は3機すべての .blend と .glb を初期形状で上書きするので、手作業による編集は事前に別名保存してください。

```powershell
& $blender --background --factory-startup --python-exit-code 1 --python 'art/blender/build.py'
```
