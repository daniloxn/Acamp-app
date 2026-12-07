import { invoke } from '@tauri-apps/api/core';

function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const cache = new WeakMap<File, Promise<File>>();

export function convertOfficeToPdf(file: File, extension: 'docx' | 'pptx'): Promise<File> {
  const cached = cache.get(file);
  if (cached) return cached;
  const conversion = fileBase64(file)
    .then(data => invoke<string>('convert_office_preview', { data, extension }))
    .then(encoded => {
      const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
      return new File([bytes], `${file.name}.pdf`, { type: 'application/pdf' });
    });
  cache.set(file, conversion);
  return conversion;
}

export function clearConversionCache(file: File) {
  cache.delete(file);
}
