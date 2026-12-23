// Muse への依頼文（決まった攻撃の分）。ページと README の両方がここを正とする
const FIGURES = {
  strike_A: `1 (top left): calm, standing ready. 2 (top right): staff raised high behind the head, scared but determined, eyes wet with tears. 3 (bottom left) and 4 (bottom right): swinging the staff down, both eyes squeezed tightly shut, teeth clenched.`,
  strike_B: `1 (top left): the hit, both eyes squeezed tightly shut, face turned down. 2 (top right): staff bouncing back, eyes still shut. 3 (bottom left): timidly looking up with only one eye open, worried. 4 (bottom right): relieved, back to a calm stance.`,
  magic: `1 (top left): staff lifted high, looking up, serious. 2 (top right): bringing the staff down. 3 (bottom left): the bottom tip of the staff hits the ground, firm eyes looking right. 4 (bottom right): praying with the staff planted, eyes gently closed, head bowed.`,
  hurt: `1 (top left): just hit, thrown backward, eyes squeezed shut in pain, mouth open. 2 (top right): planting the staff on the ground to stop the fall, one eye shut. 3 (bottom left): clinging to the staff with both hands, legs weak, head down, eyes shut, tears. 4 (bottom right): standing up again, eyes wet but looking at the enemy on the right.`,
  guard_down: `1 (top left): holding the staff out in front to block, brave, serious eyes looking right. Do not draw any shield or light. 2 (top right): both knees fallen to the ground, clinging to the staff, exhausted, eyes half closed. 3 (bottom left): sitting down on the heels, still holding the staff, eyes closing. 4 (bottom right): sitting on the heels, head hanging down, eyes closed, no strength left, the crystal drop dark and dull. In 2, 3 and 4 the robe spreads on the ground around the knees.`,
};
const PROMPT = figures => `Use the two attached images.
Image 1: the character, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a pose guide with 4 wooden mannequins holding the staff.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow and hand, and the exact angle and height of the staff. Orange arm = the character's right arm (near side). Blue arm = the character's left arm (far side). These colors are only labels: do not copy them. All 4 figures face right.
FACE AND ACTION: ${figures}
STAFF: exactly ONE staff per figure, the same length as in the guide (as tall as the character), the same gnarled wood, the same hook, and one purple crystal drop hanging from the hook. Both hands grip the staff where the mannequin's hands are.
ROBE: the long robe reaches the ground and hides the legs, with the same outline as the white skirt in the guide. Only the tips of the shoes may show.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, scarf, sleeves, vest, bag, same proportions, same colors, same line art and shading. Hair, scarf, sleeves and robe may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.`;
