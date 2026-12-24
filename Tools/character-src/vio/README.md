# ヴィオの絵の置き場所

Muse で作った絵を、ここに置く。名前は見本と同じにする：`key.png`（敵の方を向いた立ち絵）・`sheet1a_idle.png`・`sheet1b_map.png`・`sheet1c_map.png`・`sheet2_attack.png`・`sheet3_attack.png`・`sheet4_guard.png`・`sheet5_damage.png`・`sheet6_down.png`・`sheet7_down.png`（`.webp`・`.jpg` でもよい）。

頼み方と、頼む順番は `docs/muse/vio.md`。

待機の動きは `idle_rig.py`（`sheet1a_idle.png` と `sheet1b_map.png` を部品に分けて、間の形を作る。何秒に何をするかも、ここ）、呼吸は `idle_preview.py`（動画で確かめる道具でもある）。`check/` は、点検の動画と、使わなくなった前の絵。

ゲームには `idle_export.py` で入れる。部品の絵・目印・時刻を `src/client/art/vio_idle.webp`・`vio_idle.json` に書き出し、`src/client/vio.ts` が、`idle_rig.py` の `draw()` と同じ計算を毎こま行う。動きを直すときは `idle_rig.py` か `idle_preview.py` を直し、もう一度書き出す（約15秒）：

```bash
python3 Tools/character-src/vio/idle_export.py
```

1枚の立ち絵 `src/client/art/vio.webp`（顔の丸い絵と、動かせない端末で使う）も、ここから作る。`tools/make-hero-art.py` を流すと、古い正面向きの絵に戻ってしまうので、流したあとは、もう一度書き出す。
