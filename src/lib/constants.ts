export const MAX_NAME_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 250;
export const MAX_NOTE_LENGTH = 500;

export const PROJECT_COLORS: Record<import('@/types').ProjectColor, string> = {
  blue: '#4080FF',
  teal: '#00BFB8',
  green: '#3DAA6E',
  purple: '#9B59B6',
  orange: '#E8521A',
  red: '#E74C3C',
  yellow: '#F39C12',
  slate: '#7F8C8D',
};

export const PRIORITY = {
  high: { dot: 'bg-red-600', label: 'High priority' },
  medium: { dot: 'bg-amber-500', label: 'Medium priority' },
  low: { dot: 'bg-sky-600', label: 'Low priority' },
} as const;

/** Accent colour presets in Settings; the first FREE_LIMITS.accentColors are free. */
export const PRESET_COLORS = [
  { value: '#E8521A', name: 'Orange' },
  { value: '#E74C3C', name: 'Red' },
  { value: '#EC4899', name: 'Pink' },
  { value: '#9B59B6', name: 'Purple' },
  { value: '#3B82F6', name: 'Blue' },
  { value: '#14B8A6', name: 'Teal' },
  { value: '#22C55E', name: 'Green' },
  { value: '#EAB308', name: 'Yellow' },
];
