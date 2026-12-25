/** 画像は、ビルド（esbuild の file ローダー）で、置き場所の文字列になる */
declare module "*.webp" { const url: string; export default url; }
/** 曲も、同じ */
declare module "*.mp3" { const url: string; export default url; }
/** 版の番号。ビルドのときに入る（tools/build.mjs） */
declare const APP_VERSION: string;
