/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" usa os repositórios em memória; "false" usa a API HTTP. */
  readonly VITE_USE_MOCK?: string
  /** Base da API REST (padrão "/api"). */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Versão do package.json, injetada pelo Vite (vite.config.ts > define). */
declare const __APP_VERSION__: string
