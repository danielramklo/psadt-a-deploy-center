/// <reference types="vite/client" />

declare module "*.md?raw" {
  const content: string;
  export default content;
}

// App version metadata injected by Vite `define` (see vite.config.ts).
declare const __APP_VERSION__: string;
declare const __APP_BUILD_DATE__: string;
declare const __APP_BUILD_CHANNEL__: string;
