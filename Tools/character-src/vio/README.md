# ヴィオの絵の置き場所

Muse で作った絵を、ここに置く。名前は見本と同じにする：`key.png`（敵の方を向いた立ち絵）・`sheet1a_idle.png`・`sheet1b_map.png`・`sheet1c_map.png`・`sheet2_attack.png`・`sheet3_attack.png`・`sheet4_guard.png`・`sheet5_damage.png`・`sheet6_down.png`・`sheet7_down.png`（`.webp`・`.jpg` でもよい）。

頼み方と、頼む順番は `docs/muse-inbox.md`。

今の待機の動き（前の案。`sheet1b_map.png` と `sheet1c_map.png` が届いたら、新しい動きに作り直す）は `idle_rig.py`（絵を部品に分けて、間の形を作る。何秒に何をするかも、ここ）、呼吸は `idle_preview.py`（動画で確かめる道具でもある）。`check/` は、点検の動画と、絵の書き出し前のもの。`check/idle_3b_v1_muse.png` は `idle_rig.py` が部品に使うので、消さない。
