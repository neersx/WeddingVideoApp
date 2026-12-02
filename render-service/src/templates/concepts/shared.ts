// Helpers shared by the concept templates.
import type {WeddingProps} from '../types';

export const parseEventDate = (value: string | undefined): Date | null => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** "12 JUN 2027" */
export const ticketDate = (d: Date | null, fallback: string) => (d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : fallback);
/** "06 · 12 · 27" */
export const dottedDate = (d: Date | null, fallback: string) =>
  d ? [d.getMonth() + 1, d.getDate(), d.getFullYear() % 100].map((n) => String(n).padStart(2, '0')).join(' · ') : fallback;

export const coupleNames = (props: WeddingProps) => `${props.couple.partnerOne} & ${props.couple.partnerTwo}`.trim();
export const initials = (props: WeddingProps) => `${props.couple.partnerOne.charAt(0)}${props.couple.partnerTwo.charAt(0)}`.toUpperCase();
export const cityName = (props: WeddingProps) => props.venue.city || props.venue.name || '';
