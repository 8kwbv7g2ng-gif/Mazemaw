# ユノの絵 1回目の描き直し　打撃：つえを振りかぶって、振り出すまで

<!-- src/requests.mjs が sheets.js から作る。直すときは sheets.js を直す -->

- できた絵は、Claude のチャットに送る。Claude が `Tools/character-src/yuno/side_1b_strike` として、リポジトリに入れる

## 添付する絵（images to attach, in this order）

1. Image 1：ユノの絵（the character）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno_side.png
2. Image 2：姿勢の見本（the pose guide）
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_side_1b_strike.png

![Image 1](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/0_yuno_side.png)

![Image 2](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/guide_side_1b_strike.png)

## 依頼文（prompt）

```text
Use the attached images.
Image 1: the character in the exact direction to draw, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a pose guide with 8 wooden mannequins holding the staff.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image at the highest resolution available, with sharp clean lines and the same layout: 4 columns and 2 rows, exactly 8 full-body figures, same positions, same size, same camera.

ANIMATION: the figures are consecutive frames of one smooth animation, numbered from left to right, top row first. Neighbouring figures differ only a little. Draw every small difference in pose, and keep everything else exactly the same from frame to frame.
POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow and hand, and the exact angle and height of the staff. Orange arm = the character's right arm (near side). Blue arm = the character's left arm (far side). These colors are only labels: do not copy them.
DIRECTION: the same as image 1 in every figure: a side view facing right, toward an enemy who stands outside the picture on the right. The chest and the shoes point to the right, the back and the bag are on the left side, and the face is a profile turned only a tiny bit toward the viewer. Never turn the body or the face to the front. Nobody looks at the viewer.
FACE AND ACTION: 1 to 4: lifting the staff up and back, the hook leaning to the upper left, eyes open, getting scared. 5: staff highest behind the head, scared but determined. 6 to 8: starting to swing the staff forward, both eyes shut, mouth closed: in 6 the hook is still at the upper left, in 7 the staff is almost upright, in 8 the staff already leans forward with the hook at the upper RIGHT. Keep the calm, realistic anime face of image 1. A closed eye is one soft curved lash line, never a "> <" cartoon mark. No giant tears.
STAFF: exactly ONE staff per figure, the same length as in the guide (as tall as the character), the same gnarled wood, the same hook, and one purple crystal drop hanging from the hook, at exactly the angle shown in the guide. Both hands grip the staff where the mannequin's hands are: near its middle, so that a long piece of bare staff continues below the lower hand, as in the guide. Never mirror the staff: seen from the hands, the hook opens to the same side in every figure. The whole staff is bare brown wood from the top to the bottom end, also directly below the hands: no cloth, no fur, no bandage and nothing white on it.
ROBE: the long robe reaches the ground and hides the legs, with the same outline as the white skirt in the guide. Only the tips of the shoes may show.
PROPORTIONS: a slim young adult, about five and a half heads tall, exactly like image 1. The head is SMALL and the robe is NARROW. Do not make the head bigger, the body shorter or the robe wider. No chibi, no child body.
CHARACTER: identical in all 8 figures and identical to image 1: same face, same head size, hair, scarf, sleeves, vest, bag, same proportions, same colors, same fine line art and the same rich dark shading, not flat and not pale. Hair, scarf, sleeves and robe swing only a little from one frame to the next.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.
```
