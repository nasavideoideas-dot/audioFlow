/// <reference types="vite/client" />

/**
 * Environment variables read by the app. Vite only exposes variables prefixed with VITE_
 * to client code, so anything added here must carry that prefix.
 */
interface ImportMetaEnv {
  /** Public /formResponse endpoint of the Google Form backing the contact page. */
  readonly VITE_CONTACT_FORM?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
