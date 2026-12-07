// Preferências locais de interface, independentes das credenciais e dos dados de estudo.
export const appearanceOptions = {
  theme: ['system', 'light', 'dark'],
  palette: ['forest', 'ocean', 'plum'],
  font: ['acamp', 'system', 'serif'],
  size: ['standard', 'large'],
  motion: ['system', 'reduce'],
  mascot: ['neutro', 'calmo', 'bravo', 'sarcastico'],
} as const;

type AppearanceOptions = { [Key in keyof typeof appearanceOptions]: typeof appearanceOptions[Key][number] };
export type Appearance = AppearanceOptions & { name: string; welcomed: boolean };
export const defaultAppearance: Appearance = {
  theme: 'system', palette: 'forest', font: 'acamp', size: 'standard', motion: 'system', mascot: 'neutro', name: '', welcomed: false,
};
const storageKey = 'acamp-appearance-v1';

export function loadAppearance(): Appearance {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    const options = Object.fromEntries(Object.entries(appearanceOptions).map(([key, choices]) => [
      key, (choices as readonly string[]).includes(saved?.[key]) ? saved[key] : defaultAppearance[key as keyof AppearanceOptions],
    ])) as AppearanceOptions;
    return {
      ...options, name: typeof saved?.name === 'string' ? saved.name.trim().slice(0, 60) : '',
      welcomed: saved?.welcomed === true,
    };
  } catch { return defaultAppearance; }
}

export function applyAppearance(preferences: Appearance) {
  for (const key of Object.keys(appearanceOptions) as (keyof AppearanceOptions)[]) {
    document.documentElement.dataset[key] = preferences[key];
  }
}

export function saveAppearance(preferences: Appearance) {
  try { localStorage.setItem(storageKey, JSON.stringify(preferences)); return true; }
  catch { return false; }
}

export function reducedMotion() {
  return document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
