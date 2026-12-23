# キリの描き直し：画像AIへの依頼文（8枚）

`src/request.mjs` が書き出したもの。直すときは、そちらを直して作り直す。1回に添付するのは2枚：キリの見本（`0_キリの見本.png`。もとは `Tools/character-src/kiri_body.webp`）と、お手本1枚。
4人の順番は、左上 → 右上 → 左下 → 右下（待機だけは横1列で、左から順）。

## 1. 待機

刀に手を添えて立つ → 刀を抜く → 立てて持つ → 輪に指を通して回す。お手本：`../kiri-request/1-idle.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same layout: 4 full-body figures standing side by side in ONE row, feet on the same level, in the same places as the mannequins.

THE 4 FIGURES (calm ready stance, he draws one kunai and spins it):
1. FAR LEFT: standing calmly, right hand resting on the handle of the kunai at his right hip, left hand held out in front. Both kunai are at the belt.
2. CENTER-LEFT: same stance. The right hand has just pulled the right kunai out of the belt, blade pointing down and out to the left of the picture.
3. CENTER-RIGHT: same stance. The right hand holds the kunai upright in front of his right shoulder, blade pointing up and slightly to the left of the picture.
4. FAR RIGHT: same stance. His right index finger is through the RING of the kunai and the kunai is spinning: at this moment it sticks out horizontally to the left of the picture. Nothing overlaps the blade.
The head, body, both legs, both feet and the LEFT arm are the same in all 4 figures. Only the RIGHT arm and the right kunai change.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 2. 防御

両手を刀にかける → 抜く → 刃を十字に組む → 押されてこらえる。お手本：`guide_guard.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (he draws both kunai and blocks an attack coming from the right):
1. TOP-LEFT: knees bent, both hands gripping the handles of the two kunai at his hips.
2. TOP-RIGHT: both kunai just drawn and swinging forward, both blades pointing to the right of the picture.
3. BOTTOM-LEFT: low wide stance, the two kunai crossed in an X in front of him on the right side, blades pointing up. The X does not cover his face.
4. BOTTOM-RIGHT: same crossed block, pushed back a little by the impact: upper body leaning slightly to the left of the picture, gritting his teeth.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 3. 被ダメージ

打たれる → 大きくのけぞる → 戻り始める → 前にふらつく。お手本：`guide_hurt.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (he is knocked back by a hit from the right, then recovers):
1. TOP-LEFT: the moment of the hit: chest pushed back to the left of the picture, arms thrown loose.
2. TOP-RIGHT: the farthest point: upper body and head bent far back to the left of the picture, eyes squeezed shut in pain.
3. BOTTOM-LEFT: coming back up, still leaning a little to the left of the picture.
4. BOTTOM-RIGHT: staggering slightly forward, right hand returning to the kunai at his hip.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 4. 死亡

足の力が抜ける → 両ひざをつく → 座り込む → 頭が落ちる。お手本：`guide_down.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (exhausted, his legs give way, he sinks to his knees and his head drops):
1. TOP-LEFT: his knees are buckling, body still upright, arms loose.
2. TOP-RIGHT: down on both knees, arms hanging at his sides.
3. BOTTOM-LEFT: sitting on the floor on folded legs, knees apart, arms hanging, hands near the floor.
4. BOTTOM-RIGHT: same sitting pose, back rounded, head hanging down, eyes closed, completely out of strength. No blood, no wounds.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 5. 3連撃の1枚目

両手を刀へ → ため → 1撃目（斬り上げ） → 振り抜き。お手本：`../kiri-combo/guide_A.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (first slash of a three-hit attack toward the right):
1. TOP-LEFT: body lowered, both hands on the handles of the two kunai at his hips.
2. TOP-RIGHT: deeper crouch, winding up, both hands still on the kunai.
3. BOTTOM-LEFT: lunging to the right, the right arm slashes upward: right kunai pointing up and to the right. The left hand stays on the kunai at his hip.
4. BOTTOM-RIGHT: follow-through: both kunai drawn and raised in front of him, blades pointing up.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 6. 3連撃の2枚目

2撃目（斬り下ろし） → 振り抜き → 振り上げる途中 → 大きく振りかぶる。お手本：`../kiri-combo/guide_B.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (second slash, then he raises both kunai overhead):
1. TOP-LEFT: lunging to the right, the LEFT arm slashes down to the right. The right hand holds its kunai low behind him.
2. TOP-RIGHT: follow-through, body sinks lower, left kunai pointing down to the right.
3. BOTTOM-LEFT: both arms on the way up: left arm already high, right arm lower, both blades pointing to the right.
4. BOTTOM-RIGHT: both arms raised high above his head, both blades pointing up, chest open.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 7. 3連撃の3枚目

3撃目（両手で斬り下ろす） → 振り抜き → 止め → 下がって納める。お手本：`../kiri-combo/guide_C.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (third slash with both kunai, then he returns to his stance):
1. TOP-LEFT: deep lunge to the right, both arms slash down together, both blades pointing to the right and slightly down.
2. TOP-RIGHT: follow-through: body low and leaning to the right, both blades pointing down to the right.
3. BOTTOM-LEFT: holding the end of the slash, very low.
4. BOTTOM-RIGHT: stepping back up, both kunai returned to the hips, both hands on their handles.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```

## 8. 死亡の2枚目

4番の間に入る4つ：ひざが落ちる途中 → 両ひざをつく → 腰が下がる → 座って頭が下がり始める。お手本：`guide_down2.png`

```
Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with the same 2x2 layout: 4 full-body figures in the same places as the mannequins.

THE 4 FIGURES (in-between moments of the same collapse: his legs give way and he sinks down to sit on the floor):
1. TOP-LEFT: falling onto his knees: both knees bent deeply, feet leaving the floor behind him, body upright.
2. TOP-RIGHT: on both knees, body upright, arms hanging at his sides.
3. BOTTOM-LEFT: still on both knees, hips sinking down toward his heels.
4. BOTTOM-RIGHT: sitting on the floor on folded legs, knees apart, head just starting to tilt down, eyes half closed.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.
```
