export type PastelTone = 'lavender' | 'mint' | 'peach' | 'sky';

export interface PastelAccentStyle {
  tone: PastelTone;
  surface: string;
  banner: string;
  avatar: string;
  monogram: string;
}

const PASTEL_ACCENTS: Record<PastelTone, PastelAccentStyle> = {
  lavender: {
    tone: 'lavender',
    surface: 'bg-pastel-lavender text-pastel-lavender-ink',
    banner:
      'bg-gradient-to-r from-pastel-lavender via-brand-50 to-pastel-sky/60',
    avatar:
      'bg-pastel-lavender text-pastel-lavender-ink border-pastel-lavender-border',
    monogram:
      'bg-pastel-lavender text-pastel-lavender-ink border-pastel-lavender-border',
  },
  mint: {
    tone: 'mint',
    surface: 'bg-pastel-mint text-pastel-mint-ink',
    banner:
      'bg-gradient-to-r from-pastel-mint via-pastel-sky/50 to-pastel-lavender/40',
    avatar: 'bg-pastel-mint text-pastel-mint-ink border-pastel-mint-border',
    monogram: 'bg-pastel-mint text-pastel-mint-ink border-pastel-mint-border',
  },
  peach: {
    tone: 'peach',
    surface: 'bg-pastel-peach text-pastel-peach-ink',
    banner:
      'bg-gradient-to-r from-pastel-peach via-pastel-butter/60 to-pastel-lavender/40',
    avatar: 'bg-pastel-peach text-pastel-peach-ink border-pastel-peach-border',
    monogram:
      'bg-pastel-peach text-pastel-peach-ink border-pastel-peach-border',
  },
  sky: {
    tone: 'sky',
    surface: 'bg-pastel-sky text-pastel-sky-ink',
    banner:
      'bg-gradient-to-r from-pastel-sky via-pastel-lavender/50 to-pastel-mint/50',
    avatar: 'bg-pastel-sky text-pastel-sky-ink border-pastel-sky-border',
    monogram: 'bg-pastel-sky text-pastel-sky-ink border-pastel-sky-border',
  },
};

const TONES: PastelTone[] = ['lavender', 'mint', 'peach', 'sky'];

export function getPastelAccent(seed: string): PastelAccentStyle {
  const normalized = seed.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  const tone = TONES[hash % TONES.length];
  return PASTEL_ACCENTS[tone];
}

export function getCompanyMonogram(company: string): string {
  const words = company.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return 'CP';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}
