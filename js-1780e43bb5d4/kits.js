// Simple shirts in each club's home colours, drawn here. No club badges, sponsors or official pictures.
// [body, sleeves, trim, stripe]
const KITS = {
  ARS: ['#e2001a', '#fff', '#fff'], AVL: ['#7a003c', '#9ac7ee', '#9ac7ee'], BOU: ['#d71920', '#111', '#111', '#111'], BRE: ['#e30613', '#e30613', '#111', '#fff'],
  BHA: ['#0a55b5', '#0a55b5', '#fff', '#fff'], BUR: ['#6c1d45', '#99d6ea', '#99d6ea'], CHE: ['#0a3fa8', '#0a3fa8', '#fff'], COV: ['#6cbdf0', '#6cbdf0', '#fff'],
  CRY: ['#1b458f', '#1b458f', '#c4122e', '#c4122e'], EVE: ['#0b3c9c', '#0b3c9c', '#fff'], FUL: ['#fff', '#fff', '#111'], HUL: ['#f6a01a', '#111', '#111', '#111'],
  IPS: ['#1c50b0', '#fff', '#fff'], LEE: ['#fff', '#fff', '#f5c400'], LEI: ['#0b4ea2', '#0b4ea2', '#f5c400'], LIV: ['#c8102e', '#c8102e', '#fff'],
  MCI: ['#7cbce8', '#7cbce8', '#fff'], MUN: ['#d3121f', '#d3121f', '#111'], NEW: ['#fff', '#111', '#111', '#111'], NFO: ['#d4101f', '#d4101f', '#fff'],
  SOU: ['#d71920', '#d71920', '#111', '#fff'], SUN: ['#e0102a', '#e0102a', '#111', '#fff'], TOT: ['#fff', '#fff', '#13204d'], WHU: ['#7a263a', '#8fc7ea', '#8fc7ea'], WOL: ['#fdb913', '#fdb913', '#111'],
};
const KEEPER = ['#d9f04a', '#d9f04a', '#23301a'], PLAIN = ['#b9b3bd', '#b9b3bd', '#5c5560'];

const BODY = 'M20 5C17 6 15 8 14.5 11L16 30C16.3 40 15.8 48 15.5 54Q30 58.5 44.5 54C44.2 48 43.7 40 44 30L45.5 11C45 8 43 6 40 5L36.5 3.5Q30 11 23.5 3.5Z';
const ARMS = ['M20 5C13 7 9 10 7 15L2.5 28Q6.5 32 13 32.5L17 20Z', 'M40 5C47 7 51 10 53 15L57.5 28Q53.5 32 47 32.5L43 20Z'];
const CUFFS = 'M3.4 25.5 2.5 28Q6.5 32 13 32.5L13.8 30Q8 29.5 3.4 25.5ZM56.6 25.5 57.5 28Q53.5 32 47 32.5L46.2 30Q52 29.5 56.6 25.5Z';

// Light and shade shared by every shirt, put into the page once.
export const SHADES = `<svg class="shades" aria-hidden="true"><defs><clipPath id="kit-body"><path d="${BODY}"/></clipPath>
  <linearGradient id="kit-round"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".2" stop-color="#000" stop-opacity=".06"/><stop offset=".38" stop-color="#fff" stop-opacity=".34"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
  <linearGradient id="kit-fall" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
  <linearGradient id="kit-left" x1="0" y1=".3" x2="1" y2=".7"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".4" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
  <linearGradient id="kit-right" x1="0" y1=".7" x2="1" y2=".3"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".55" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs></svg>`;

export function shirt(club, pos) {
  const [body, sleeve, trim, stripe] = pos === 1 ? KEEPER : KITS[club] || PLAIN;
  const bands = stripe ? [17.5, 24.5, 31.5, 38.5].map((x) => `<path d="M${x} 0h4v60h-4z" fill="${stripe}"/>`).join('') : '';
  return `<svg class="kit" viewBox="0 0 60 60" aria-hidden="true"><path d="M23.5 3.5Q30 .8 36.5 3.5L34 10H26Z" fill="${trim}"/><path d="M23.5 3.5Q30 .8 36.5 3.5L34 10H26Z" fill="#0006"/>
    <path d="${ARMS.join('')}" fill="${sleeve}"/><path d="${CUFFS}" fill="${trim}"/><path d="${ARMS[0]}" fill="url(#kit-left)"/><path d="${ARMS[1]}" fill="url(#kit-right)"/>
    <path d="${BODY}" fill="${body}"/><g clip-path="url(#kit-body)">${bands}<path d="M15 24Q24 29 27 40 21 32 15 31ZM45 22Q38 28 35 42 42 34 45 32ZM18 55Q28 50 33 42 32 53 26 58Z" fill="#0002"/><path d="M16 18Q26 22 31 34 24 25 16 22ZM37 54Q42 48 43 40 40 46 34 50Z" fill="#fff3"/></g>
    <path d="${BODY}" fill="url(#kit-round)"/><path d="${BODY}" fill="url(#kit-fall)"/><path d="M23.5 3.5Q30 11 36.5 3.5" fill="none" stroke="${trim}" stroke-width="2.2" stroke-linecap="round"/><path d="M23 5Q30 13 37 5" fill="none" stroke="#0004" stroke-width=".7"/></svg>`;
}

const drawn = (inside) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;
export const ICONS = {
  bboost: drawn('<path d="M4 14h16M6 14v5M18 14v5M12 10V3M8.5 6.5 12 3l3.5 3.5"/>'),
  freehit: drawn('<path d="M13 2 5 13h6l-1 9 9-12h-6z"/>'),
  wildcard: drawn('<rect x="6" y="3" width="12" height="18" rx="2"/><path d="m12 8 1.3 2.700 2.900.4-2.100 2 .5 2.900-2.600-1.400L9.400 16l.5-2.900-2.100-2 2.900-.4z"/>'),
  '3xc': drawn('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9.500 9.500l5 5M14.5 9.500l-5 5"/>'),
};
