# ユノの絵 0回目　横向きの立ち絵（向きちがいの5人）

<!-- src/requests.mjs が sheets.js から作る。直すときは sheets.js を直す -->

- できた絵は、Claude のチャットに送る。Claude が `Tools/character-src/yuno/0_side` として、リポジトリに入れる

## 添付する絵（images to attach, in this order）

1. Image 1：ユノの絵（the character）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno.png
2. Image 2：姿勢の見本（the pose guide）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_0_side.png

![Image 1](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno.png)

![Image 2](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_0_side.png)

## 依頼文（prompt）

```text
Use the attached images.
Image 1: the character, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a guide with 5 wooden mannequins, showing how far the character is turned.

Make a character turnaround for a side-view battle game: ONE 16:9 image at the highest resolution available, with sharp clean lines, 1 row of exactly 5 full-body figures of the character from image 1, at the same positions, size and camera as the mannequins in image 2.

MOST IMPORTANT, THE DIRECTION: the enemy stands outside the picture on the right, and the character looks at the enemy, NOT at the viewer. In image 1 the character is turned toward the viewer. Do not copy that direction. Turn the whole character to the right: head, chest, hips, robe and shoes. Nobody looks at the viewer.
Side view means: only ONE eye is visible, the nose and lips form the outline of the face, the chest and the hands point to the right, the back and the bag are on the left side, the shoes point to the right.
Figure 1: exact side view (90 degrees), head and body.
Figure 2: head in exact side view (90 degrees), body turned only a little toward the viewer (75 degrees), so that some of the blue vest can be seen.
Figure 3: body in exact side view (90 degrees), head turned only a little toward the viewer (75 degrees): the far eye is just barely visible, still looking at the enemy.
Figure 4: head and body both turned only a little toward the viewer (75 degrees), still looking at the enemy.
Figure 5: exact side view (90 degrees), one foot forward, the upper body leaning slightly toward the enemy.
FACE: the same in all 5 figures: eyes open, calm, a little timid but brave, mouth closed.
POSE: standing, both hands hold the staff upright in front of the body, on the right side, where the mannequin's hands are. The staff never covers the face. Orange arm = the character's right arm (near side). Blue arm = the left arm (far side). These colors are only labels: do not copy them.
STAFF: exactly ONE staff per figure, as tall as in the guide, the same gnarled wood, the same hook opening to the right, and one purple crystal drop hanging straight down from the hook.
CHARACTER: apart from the direction, identical to image 1 in all 5 figures: same hair, same face and age, same head size, scarf, sleeves, vest, bag, robe, same proportions, same colors, same line art and shading. The scarf is wrapped around the neck, with no loose end flying behind. The robe hangs still and reaches the ground. Only the tips of the shoes show.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.
```
