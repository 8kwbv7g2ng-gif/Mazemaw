# ノアの攻撃・防御・ダメージ・死亡を Muse に頼む（9枚・36姿勢）

新しい立ち絵（ほぼ真横）に合わせて作り直した依頼。文をそのまま貼って送る。画像のリンクが入っているので、添付はいらない。
Muse が「リンクを開けない」と答えたら、`character.png` とその番号の見本を添付して、同じ文を送る。姿勢の並びは左上→右上→左下→右下。
待機は立ち絵1枚から作るので、頼まない（`../noa-idle/src/`）。ほかの動きは待機の構えから始まり、死亡以外は構えに戻る。

![キャラの見本](character.png)

## 1. 攻撃 1／3（盾で殴る）

![見本](1_attack.png)

構え 0秒、ため 0.175秒、踏み出し 0.275秒、盾打ち 0.35秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/1_attack.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: relaxed stance, sword resting on his right shoulder with the blade pointing up and back (to the upper left), shield upright in front of him, both feet on the ground.
- Top right: winding up: body lowered, sword arm drawn back, both feet on the ground.
- Bottom left: stepping forward: the front (left) foot is lifted in the air, shield starting to push forward, sword held back.
- Bottom right: shield bash: long low lunge, front foot planted, left arm pushing the shield far forward with a gap between body and shield, sword arm stretched back.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 2. 攻撃 2／3（斬り下ろす）

![見本](2_attack.png)

振り上げ 0.55秒、振り下ろし 0.6秒、斬り 0.9秒、引きはじめ 1.05秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/2_attack.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: long lunge, sword raised high above the head, blade pointing up and back (to the upper left).
- Top right: the sword swinging over the head, right arm straight up, blade pointing up and slightly forward (to the right); the shield is still in front of him.
- Bottom left: deep lunge after the cut: body leaning far forward, right arm stretched forward, blade pointing forward and down (to the lower right); the shield is behind his back.
- Bottom right: still in the lunge, right elbow bent, hand pulled back to the waist, blade level and pointing forward (to the right); the shield is behind the body.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 3. 攻撃 3／3（構えに戻る）

![見本](3_attack.png)

剣を引く 1.1秒、剣を立てる 1.15秒、盾を前へ 1.25秒、戻りぎわ 1.45秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/3_attack.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: rising from the lunge, right hand in front of the belly, blade pointing up and forward (to the upper right); the shield is still behind his back.
- Top right: standing up, right hand at the right shoulder, blade almost straight up; the shield is in front of him again, held a little away from the body.
- Bottom left: almost standing, right hand beside the shoulder, blade pointing up and slightly back; the shield is in front of him, the front foot just above the ground.
- Bottom right: standing, right elbow bent, blade pointing up and slightly back; shield upright in front of him, the front foot about to land.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 4. 防御 1／2（盾を突き出して受ける）

![見本](4_guard.png)

構え 0秒、突き出しはじめ 0.05秒、突き出す 0.175秒、当たる 0.325秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/4_guard.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: relaxed stance, sword resting on his right shoulder with the blade pointing up and back (to the upper left), shield upright in front of him, both feet on the ground.
- Top right: starting to push the shield forward, front foot stepping forward, sword swung back and level, blade pointing back (to the left).
- Bottom left: shield pushed far forward with the left arm, a gap between body and shield, body leaning forward, sword held low behind him, blade pointing back and down.
- Bottom right: the moment the blow lands: shield driven back toward his body and standing upright, knees bent, sword behind him, blade pointing back and down.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 5. 防御 2／2（押し返して戻る）

![見本](5_guard.png)

押し返す 0.625秒、戻りはじめ 0.9秒、剣を上げる 0.975秒、戻りぎわ 1.025秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/5_guard.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: pushing the shield forward again, body leaning forward, sword held low, blade pointing down and slightly back.
- Top right: returning to the stance: shield upright close to the body, front foot just above the ground, sword level and pointing back (to the left).
- Bottom left: almost standing, right hand near the shoulder, blade pointing back and slightly up.
- Bottom right: almost standing, right hand at the shoulder, blade pointing back and up.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 6. ダメージ 1／2（のけぞる）

![見本](6_hurt.png)

構え 0秒、当たる 0.1秒、のけぞる 0.25秒、戻りはじめ 0.35秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/6_hurt.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: relaxed stance, sword resting on his right shoulder with the blade pointing up and back (to the upper left), shield upright in front of him, both feet on the ground.
- Top right: hit: upper body thrown back, head tilted up, shield tilted away with its top toward him, front toes raised, blade pointing back and down.
- Bottom left: the strongest recoil: upper body and head bent far back, looking up, shield tilted, front toes raised, blade almost level and pointing back (to the left).
- Bottom right: still bent back but recovering, blade pointing back and down.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 7. ダメージ 2／2（立て直す）

![見本](7_hurt.png)

起き上がる 0.4秒、前かがみ 0.525秒、立て直す 0.7秒、戻りぎわ 0.825秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/7_hurt.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: upper body coming back upright, shield a little tilted, blade pointing down and back.
- Top right: bent forward from the effort, head lowered, shield upright, blade hanging straight down.
- Bottom left: straightening up, right elbow bent, blade level and pointing back (to the left).
- Bottom right: almost standing, right hand at the shoulder, blade pointing back and up.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 8. 死亡 1／2（当たって、こらえる）

![見本](8_death.png)

構え 0秒、当たる 0.05秒、のけぞる 0.125秒、こらえる 0.325秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/8_death.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: relaxed stance, sword resting on his right shoulder with the blade pointing up and back (to the upper left), shield upright in front of him, both feet on the ground.
- Top right: hit: upper body jerked back, sword knocked off the shoulder, blade pointing back and down.
- Bottom left: upper body bent back, head tilted up, shield tilted, blade pointing back and down.
- Bottom right: coming upright again on bent knees, sword low, blade pointing down and slightly back.
EQUIPMENT: the sword is always in his RIGHT hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## 9. 死亡 2／2（剣を落とし、立ったまま力つきる）

![見本](9_death.png)

踏みとどまる 0.5秒、盾を構える 0.9秒、剣が落ちる 1.15秒、力つきる 2秒

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-motions/9_death.png

Image 1: the character, a huge armored knight seen almost from the side, facing right (closed blue helmet with pale-blue eye glow, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

DIRECTION: all 4 figures face RIGHT, almost a side view, the same direction as image 1. We see his right side. The helmet points right. Never turn him toward the viewer.
POSE: copy each mannequin's pose exactly: body lean, head tilt, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them.
FEET: draw both feet exactly where the guide has them. The right foot (orange, at the back, left side of the picture) always stays on the ground. Never lift it, never swing it forward.
FIGURES:
- Top left: holding his ground: body leaning forward, sword hanging, blade pointing straight down.
- Top right: standing tall one last time, shield upright, blade pointing straight down.
- Bottom left: the sword is falling: right hand empty and hanging, the sword is in the air next to his right shin, blade pointing back and down, not touching the hand.
- Bottom right: dead on his feet: still standing behind the shield, head hanging down, right arm hanging limp with an empty hand, the sword lying flat on the ground beside his back foot; the eyes no longer glow.
EQUIPMENT: in the top two figures the sword is in his RIGHT hand. In the bottom two figures he has let go of it: his right hand is EMPTY and open, and the only sword is the one below the hand. The shield is always on his LEFT arm, as tall as in the guide and tilted exactly like the guide. It faces the enemy, so we see it from the side: tall and narrow. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, very broad build (the mannequin is thinner than he is; do not make him slimmer), same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## src/

`turn.mjs`：決めた動きを新しい向きへ向け直す計算。`turn.js`：見本を描く。もとの動きは `../../pose-guides/noa-motions/`
