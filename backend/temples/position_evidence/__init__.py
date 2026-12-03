"""位置根拠の取得基盤（Position Evidence Acquisition Foundation）の Phase 1A。

このパッケージは、合成データだけで動くオフラインの処理だけを持つ。

- adapters：GeoJSON の解析と、属性名と意味の対応表（Field Profile）
- extraction：神社の地物の抽出（座標の検査・点の意味・重複の扱い）
- matching：対象の神社と地物の照合（照合ラベルだけを返す）
- evidence：G2 の個別評価に出す材料（判定を含まない記録）

持たないもの：外部通信、DB、GIS、区域ポリゴンでの絞り込み、タイルの取得、
通信予算、中断と再開（これらは Phase 1B 以降）。
設計の参照：GSI_position_acquisition_foundation_r3.md（r3）。
"""
