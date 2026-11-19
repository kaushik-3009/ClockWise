/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** "true" turns the free/Pro split on (see src/lib/plan.ts). */
  readonly VITE_PAYWALL?: string;
  /** ISO date the paywall launched; older accounts get a free Pro period. */
  readonly VITE_PAYWALL_LAUNCH?: string;
  readonly VITE_CHECKOUT_URL_YEARLY?: string;
  readonly VITE_CHECKOUT_URL_LIFETIME?: string;
  readonly VITE_MANAGE_SUBSCRIPTION_URL?: string;
  /** Shown in the Terms / Privacy / Refund pages. */
  readonly VITE_LEGAL_NAME?: string;
  readonly VITE_LEGAL_EMAIL?: string;
  readonly VITE_LEGAL_JURISDICTION?: string;
}
