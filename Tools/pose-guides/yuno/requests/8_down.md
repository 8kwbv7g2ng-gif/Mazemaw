# ユノの絵 8回目　死亡

<!-- src/requests.mjs が sheets.js から作る。直すときは sheets.js を直す -->

- できた絵の名前と置き場所（save the result as）：`Tools/character-src/yuno/8_down.png`
- ブランチ（branch）：`claude/sharp-babbage-f0cyud`
- 人が入れるとき：[ここを開いて、絵を選ぶ](https://github.com/8kwbv7g2ng-gif/mazemaw/upload/claude/sharp-babbage-f0cyud/Tools/character-src/yuno)（名前はそのままでよい）

## 添付する絵（images to attach, in this order）

1. Image 1：ユノの絵（the character）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno.png
2. Image 2：姿勢の見本（the pose guide）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_8_down.png
3. Image 3：1回目にできた絵（a finished sheet of the same character）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/character-src/yuno/1_idle.png

![Image 1](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno.png)

![Image 2](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_8_down.png)

![Image 3](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/character-src/yuno/1_idle.png)

## 依頼文（prompt）

```text
Use the attached images.
Image 1: the character, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a pose guide with 8 wooden mannequins holding the staff. Image 3 (only if attached): a finished sheet of the same character. Match its face, clothes, colors, line thickness and figure size exactly, but do not copy its poses.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image with the same layout: 4 columns and 2 rows, 8 full-body figures, same positions, same size, same camera.

ANIMATION: the figures are consecutive frames of one smooth animation, numbered from left to right, top row first. Neighbouring figures differ only a little. Draw every small difference in pose, and keep everything else exactly the same from frame to frame.
POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow and hand, and the exact angle and height of the staff. Orange arm = the character's right arm (near side). Blue arm = the character's left arm (far side). These colors are only labels: do not copy them. All figures face right.
FACE AND ACTION: 1 and 2: legs giving way, clinging to the staff, exhausted. 3: both knees on the ground, eyes half closed. 4 to 6: slowly sitting down on the heels, still holding the staff, eyes closing. 7: head hanging down, eyes closed. 8: no strength left, the crystal drop dark and dull. From 3 on, the robe spreads on the ground around the knees.
STAFF: exactly ONE staff per figure, the same length as in the guide (as tall as the character), the same gnarled wood, the same hook, and one purple crystal drop hanging from the hook. Both hands grip the staff where the mannequin's hands are.
ROBE: the long robe reaches the ground and hides the legs, with the same outline as the white skirt in the guide. Only the tips of the shoes may show.
CHARACTER: identical in all 8 figures and identical to image 1: same face, same head size, hair, scarf, sleeves, vest, bag, same proportions, same colors, same line art and shading. Hair, scarf, sleeves and robe swing only a little from one frame to the next.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.
```
