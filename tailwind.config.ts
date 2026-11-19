import type { Config } from 'tailwindcss';

/**
 * Colours are CSS variables (they change with the theme and accent), which
 * Tailwind can't add alpha to on its own: `border-success/30` would emit
 * nothing. As a function, a token returns the variable, mixed with transparent
 * when an opacity modifier is used.
 */
const token =
  (name: string) =>
  ({ opacityValue }: { opacityValue?: string }) =>
    opacityValue === undefined || opacityValue === '1'
      ? `var(${name})`
      : `color-mix(in srgb, var(${name}) calc(${opacityValue} * 100%), transparent)`;

export default {
  // Hover styles only apply on devices that can hover, so they don't stick after a tap.
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // The legacy *-opacity utilities aren't used; without them, colours without
  // an opacity modifier compile to the plain variable.
  corePlugins: {
    textOpacity: false,
    backgroundOpacity: false,
    borderOpacity: false,
    divideOpacity: false,
    placeholderOpacity: false,
    ringOpacity: false,
  },
  theme: {
    extend: {
      screens: {
        '3xl': '1920px',
        '4xl': '2400px',
        // Phones on their side: short AND wide enough for two columns. Height
        // alone would also match a portrait phone with the keyboard open.
        'phone-l': { raw: '(max-height: 500px) and (min-width: 568px)' },
      },
      colors: {
        brand: token('--color-brand'),
        'brand-hover': token('--color-brand-hover'),
        'brand-light': token('--color-brand-light'),
        'brand-alpha': token('--color-brand-alpha'),
        'brand-solid': token('--color-brand-solid'),
        'brand-text': token('--color-brand-text'),
        'bg-primary': token('--bg-primary'),
        'bg-secondary': token('--bg-secondary'),
        'bg-tertiary': token('--bg-tertiary'),
        'bg-card': token('--bg-card'),
        'bg-sidebar': token('--bg-sidebar'),
        'border-base': token('--border-color'),
        'border-strong': token('--border-strong'),
        'border-input': token('--border-input'),
        'text-base': token('--text-primary'),
        'text-sub': token('--text-secondary'),
        'text-muted': token('--text-muted'),
        'text-inverse': token('--text-inverse'),
        success: token('--color-success'),
        'success-light': token('--color-success-light'),
        'success-text': token('--color-success-text'),
        'warning-text': token('--color-warning-text'),
        warning: token('--color-warning'),
        error: token('--color-error'),
        'error-hover': token('--color-error-hover'),
        'error-light': token('--color-error-light'),
        'error-text': token('--color-error-text'),
        'error-solid': token('--color-error-solid'),
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'sans-serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        mono: ['"DM Mono"', 'monospace'],
      },
      fontSize: {
        timer: ['120px', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'timer-sm': ['80px', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'timer-hms': ['56px', { lineHeight: '1', letterSpacing: '0' }],
        '2xs': ['10px', { lineHeight: '1.4' }],
        xs: ['12px', { lineHeight: '1.5' }],
        sm: ['13px', { lineHeight: '1.5' }],
        base: ['14px', { lineHeight: '1.6' }],
        md: ['16px', { lineHeight: '1.5' }],
        lg: ['18px', { lineHeight: '1.4' }],
        xl: ['20px', { lineHeight: '1.3' }],
        '2xl': ['24px', { lineHeight: '1.2' }],
        '3xl': ['32px', { lineHeight: '1.1' }],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        elevated: 'var(--shadow-elevated)',
        modal: 'var(--shadow-modal)',
      },
      transitionDuration: {
        fast: '150ms',
        base: '200ms',
        slow: '300ms',
      },
      minHeight: {
        '9': '2.25rem',
        '11': '2.75rem',
      },
      gridTemplateColumns: {
        '20': 'repeat(20, minmax(0, 1fr))',
      },
    },
  },
  plugins: [],
} satisfies Config;
