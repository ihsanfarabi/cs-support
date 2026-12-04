import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

export const colorModes = ['light', 'dark'] as const;

const amounts = { fontFamily: '"Hepta Slab", Georgia, serif', fontWeight: '500', letterSpacing: '-0.02em' };

const ink = ['#17304f', '#e6eef6'] as const;
const softInk = ['#44586e', '#a9b9c9'] as const;
const text = {
  '--color-text-primary': `light-dark(${ink.join()})`,
  '--color-text-secondary': `light-dark(${softInk.join()})`,
};

/**
 * Each color means one thing: blue is the app, green is money returned, purple is with staff, and red is declined.
 * Display text is for amounts of money.
 */
export const walletTheme = defineTheme({
  name: 'wallet',
  extends: neutralTheme,
  tokens: {
    '--color-background-surface': ['#ffffff', '#14212f'],
    '--color-background-card': ['#ffffff', '#1b2b3c'],
    '--color-background-popover': ['#ffffff', '#1b2b3c'],
    '--color-background-body': ['#e4ecf3', '#0d1824'],
    '--color-background-muted': ['#e4ecf3', '#0d1824'],
    '--color-text-primary': [...ink],
    '--color-text-secondary': [...softInk],
    '--color-neutral': ['#17304f14', '#e6eef61f'],
    '--color-border-control': ['#7f93a6', '#6b8096'],

    '--color-accent': ['#1d5c9e', '#8bbcec'],
    '--color-on-accent': ['#ffffff', '#0d1824'],
    '--color-accent-muted': ['#d3e2f1', '#24405e'],
    '--color-text-accent': ['#1d5c9e', '#8bbcec'],
    '--color-icon-accent': ['#1d5c9e', '#8bbcec'],

    '--color-success': ['#24704a', '#2b7d54'],
    '--color-on-success': '#ffffff',
    '--color-text-success': ['#24704a', '#8fd0ad'],

    '--color-info': ['#674a8f', '#7d5fa8'],
    '--color-on-info': '#ffffff',
    '--color-text-info': ['#674a8f', '#c9b4e4'],
    '--color-info-muted': ['#ebe4f4', '#37294d'],
    '--color-on-info-muted': ['#4b3370', '#d9c9ee'],

    '--color-error': ['#b02a4c', '#c2405f'],
    '--color-on-error': '#ffffff',
    '--color-text-error': ['#b02a4c', '#f09aac'],
  },
  components: {
    // The bar is blue in both modes, so the text on it is white. The customer list keeps the normal colors.
    'app-shell-header': {
      base: { backgroundColor: '#1d5c9e', '--color-text-primary': '#ffffff', '--color-text-secondary': '#ffffff' },
    },
    'top-nav-item': {
      base: { ':focus-visible': { outlineColor: 'currentColor' } },
      selected: { color: '#1d5c9e', backgroundColor: '#ffffff' },
    },
    selector: { base: text },
    'selector-popup': { base: text },
    card: { base: { borderRadius: '4px' } },
    heading: { 'type:display-3+level:2': amounts },
    text: { 'type:display-1': amounts, 'type:display-3': amounts },
    section: {
      'variant:returned': { backgroundColor: 'var(--color-success)', color: 'var(--color-on-success)' },
      'variant:staff': { backgroundColor: 'var(--color-info)', color: 'var(--color-on-info)' },
      'variant:declined': { backgroundColor: 'var(--color-error)', color: 'var(--color-on-error)' },
    },
    'status-dot': { 'variant:staff': { backgroundColor: 'var(--color-text-info)' } },
  },
});
