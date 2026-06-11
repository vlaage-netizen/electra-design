/**
 * Design System — Naive Graphics Style
 *
 * Style: Simple, friendly, approachable. Flat design with subtle shadows,
 * rounded corners, and playful but professional colors.
 */

// Color palette
export const colors = {
  // Primary (electric/energy theme)
  primary: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6', // main
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
  },

  // Success (green)
  success: {
    50: '#f0fdf4',
    100: '#dcfce7',
    200: '#bbf7d0',
    300: '#86efac',
    400: '#4ade80',
    500: '#22c55e', // main
    600: '#16a34a',
    700: '#15803d',
    800: '#166534',
    900: '#14532d',
  },

  // Warning (amber)
  warning: {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    300: '#fcd34d',
    400: '#fbbf24',
    500: '#f59e0b', // main
    600: '#d97706',
    700: '#b45309',
    800: '#92400e',
    900: '#78350f',
  },

  // Danger (red)
  danger: {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    300: '#fca5a5',
    400: '#f87171',
    500: '#ef4444', // main
    600: '#dc2626',
    700: '#b91c1c',
    800: '#991b1b',
    900: '#7f1d1d',
  },

  // Neutrals
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
};

// Typography
export const typography = {
  fontFamily: {
    sans: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", monospace',
  },
  fontSize: {
    xs: '0.75rem',    // 12px
    sm: '0.875rem',   // 14px
    base: '1rem',     // 16px
    lg: '1.125rem',   // 18px
    xl: '1.25rem',    // 20px
    '2xl': '1.5rem',  // 24px
    '3xl': '1.875rem', // 30px
    '4xl': '2.25rem',  // 36px
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
};

// Spacing
export const spacing = {
  xs: '0.25rem',  // 4px
  sm: '0.5rem',   // 8px
  md: '1rem',     // 16px
  lg: '1.5rem',   // 24px
  xl: '2rem',     // 32px
  '2xl': '3rem',  // 48px
};

// Border radius
export const radius = {
  sm: '6px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  full: '9999px',
};

// Shadows
export const shadows = {
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
};

// Tailwind config additions (to be added to tailwind.config.js)
export const tailwindConfig = {
  theme: {
    extend: {
      colors: {
        primary: colors.primary,
        success: colors.success,
        warning: colors.warning,
        danger: colors.danger,
      },
      borderRadius: {
        sm: radius.sm,
        md: radius.md,
        lg: radius.lg,
        xl: radius.xl,
      },
      boxShadow: {
        sm: shadows.sm,
        md: shadows.md,
        lg: shadows.lg,
        xl: shadows.xl,
      },
    },
  },
};

// Component styles

// Button variants
export const buttonStyles = {
  primary: `
    bg-primary-500 text-white
    hover:bg-primary-600
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors duration-200
  `,
  secondary: `
    bg-white text-primary-600 border border-primary-300
    hover:bg-primary-50
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors duration-200
  `,
  ghost: `
    bg-transparent text-primary-600
    hover:bg-primary-50
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors duration-200
  `,
  danger: `
    bg-danger-500 text-white
    hover:bg-danger-600
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors duration-200
  `,
  success: `
    bg-success-500 text-white
    hover:bg-success-600
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-colors duration-200
  `,
};

// Card styles
export const cardStyles = {
  base: `
    bg-white rounded-${radius.lg} border border-gray-200
    shadow-sm hover:shadow-md transition-shadow duration-200
  `,
  elevated: `
    bg-white rounded-${radius.lg} shadow-lg
  `,
  flat: `
    bg-gray-50 rounded-${radius.lg} border border-gray-100
  `,
};

// Input styles
export const inputStyles = {
  base: `
    w-full px-4 py-3 text-base
    border border-gray-300 rounded-${radius.md}
    focus:ring-2 focus:ring-primary-500 focus:border-primary-500
    outline-none transition-all duration-200
    placeholder:text-gray-400
  `,
  error: `
    border-danger-300 bg-danger-50
    focus:ring-danger-500 focus:border-danger-500
  `,
  disabled: `
    bg-gray-100 text-gray-500 cursor-not-allowed
  `,
};

// Status indicators
export const statusColors = {
  empty: {
    bg: 'bg-gray-100',
    text: 'text-gray-500',
    border: 'border-gray-200',
    dot: 'bg-gray-300',
  },
  partial: {
    bg: 'bg-warning-50',
    text: 'text-warning-700',
    border: 'border-warning-200',
    dot: 'bg-warning-400',
  },
  complete: {
    bg: 'bg-success-50',
    text: 'text-success-700',
    border: 'border-success-200',
    dot: 'bg-success-500',
  },
  error: {
    bg: 'bg-danger-50',
    text: 'text-danger-700',
    border: 'border-danger-200',
    dot: 'bg-danger-500',
  },
};

// Animations
export const animations = {
  fadeIn: 'animate-fade-in',
  slideUp: 'animate-slide-up',
  slideDown: 'animate-slide-down',
  pulse: 'animate-pulse',
  spin: 'animate-spin',
};

// CSS keyframes (for tailwind config)
export const keyframes = {
  'fade-in': {
    '0%': { opacity: '0' },
    '100%': { opacity: '1' },
  },
  'slide-up': {
    '0%': { transform: 'translateY(10px)', opacity: '0' },
    '100%': { transform: 'translateY(0)', opacity: '1' },
  },
  'slide-down': {
    '0%': { transform: 'translateY(-10px)', opacity: '0' },
    '100%': { transform: 'translateY(0)', opacity: '1' },
  },
};
