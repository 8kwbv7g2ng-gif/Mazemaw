// 画面の文字の下ごしらえ。

/** 名前などの、人が打った文字を、そのまま HTML にしない（タグとして働かないように置きかえる） */
export const esc = (s: string): string => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
