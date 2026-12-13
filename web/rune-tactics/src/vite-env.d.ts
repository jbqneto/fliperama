/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RUNE_TACTICS_ENVIRONMENT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
