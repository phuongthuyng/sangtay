/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Địa chỉ API (Render) */
  readonly VITE_API_URL?: string;
  /** OAuth client ID loại "Web application" trên Google Cloud */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Sentry DSN của web */
  readonly VITE_SENTRY_DSN?: string;
  /** Goong Map Tiles key (khác key REST của server) */
  readonly VITE_GOONG_MAPTILES_KEY?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
