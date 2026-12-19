/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RPC_URL?: string;
  readonly VITE_CONTRACT_ADDRESS?: string;
  readonly VITE_FROM_BLOCK?: string;
  readonly VITE_PLAYBACK_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
