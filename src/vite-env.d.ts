/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Which experience to render. See .env.example. */
  readonly VITE_SITE_MODE?: 'coming-soon' | 'live'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
