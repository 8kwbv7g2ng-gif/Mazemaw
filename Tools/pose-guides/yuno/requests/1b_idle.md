# ユノの絵 1回目の続き　待機：間の12枚

<!-- src/requests.mjs が sheets.js から作る。直すときは sheets.js を直す -->

- できた絵は、Claude のチャットに送る。Claude が `Tools/character-src/yuno/1b_idle` として、リポジトリに入れる

## 添付する絵（images to attach, in this order）

1. Image 1：ユノの絵（the character）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno.png
2. Image 2：姿勢の見本（the pose guide）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_1b_idle.png
3. Image 3：1回目にできた絵（a finished sheet of the same character）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/character-src/yuno/1_idle.jpg

![Image 1](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno.png)

![Image 2](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_1b_idle.png)

![Image 3](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/character-src/yuno/1_idle.jpg)

## 依頼文（prompt）

```text
Use the attached images.
Image 1: the character, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a pose guide with 12 wooden mannequins holding the staff. Image 3 (only if attached): a finished sheet of the same character. Match its face, clothes, colors, line thickness and figure size exactly, but do not copy its poses.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image at the highest resolution available, with sharp clean lines and the same layout: 6 columns and 2 rows, exactly 12 full-body figures, same positions, same size, same camera.

ANIMATION: the figures are consecutive frames of one smooth animation, numbered from left to right, top row first. Neighbouring figures differ only a little. Draw every small difference in pose, and keep everything else exactly the same from frame to frame.
POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow and hand, and the exact angle and height of the staff. Orange arm = the character's right arm (near side). Blue arm = the character's left arm (far side). These colors are only labels: do not copy them. All figures face right.
FACE AND ACTION: These are the in-between frames of image 3: figure 1 here comes between figures 1 and 2 of image 3, and so on. The character stands still in a soft breeze. This is a seamless loop: after figure 12 comes figure 1 again.
BREATHING MUST BE VERY SHALLOW: the head stays level and at the same height in all 12 figures, and the shoulders rise and fall only by a hair. Never bend forward, never look down or up, never puff out the chest. The face is the same in all 12 figures: eyes open, calm, a little timid, looking to the right, mouth closed.
WHAT MOVES CLEARLY IS THE CLOTH: the robe hem, the wide sleeves, the ends of the scarf, the hair tips and the hanging crystal drop swing together, slowly and softly. Figure 1: hanging straight, starting to move to the right. Figure 4: farthest to the right. Figure 7: hanging straight again, moving to the left. Figure 10: farthest to the left. The other figures are evenly in between. The crystal drop always hangs downward and never tilts more than 25 degrees.
The feet stay in exactly the same place in every cell.
STAFF: exactly ONE staff per figure, the same length as in the guide (as tall as the character), the same gnarled wood, the same hook, and one purple crystal drop hanging from the hook, at exactly the angle shown in the guide. Both hands grip the staff where the mannequin's hands are.
ROBE: the long robe reaches the ground and hides the legs, with the same outline as the white skirt in the guide. Only the tips of the shoes may show.
CHARACTER: identical in all 12 figures and identical to image 1: same face, same head size, hair, scarf, sleeves, vest, bag, same proportions, same colors, same line art and shading. Hair, scarf, sleeves and robe swing only a little from one frame to the next.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.
```
