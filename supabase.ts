import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const PRODUCT_IMAGES_BUCKET = 'product-images';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function normalizeSupabaseUrl(raw: string | undefined): string {
  const value = (raw || '').trim().replace(/\/+$/, '');
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  // Allow entering a bare Supabase project ref ID safely
  if (/^[a-z0-9-]+$/i.test(value)) {
    return `https://${value}.supabase.co`;
  }
  return '';
}

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const rawKey = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  ''
).trim();

export const supabaseUrl = normalizeSupabaseUrl(rawUrl);
export const isSupabaseConfigured = Boolean(supabaseUrl && rawKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, rawKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    })
  : null;

/** Checks if a persisted Supabase auth session key exists in localStorage (UI loading hint only, never grants access). */
export function hasStoredSupabaseSession(): boolean {
  if (!isSupabaseConfigured || typeof window === 'undefined') return false;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const val = window.localStorage.getItem(key);
        if (val && val !== 'null' && val !== '{}') {
          return true;
        }
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function getPublicProductImageUrl(pathOrUrl: string): string {
  const cleaned = (pathOrUrl || '').trim();
  if (!cleaned) return '';
  if (
    /^https?:\/\//i.test(cleaned) ||
    cleaned.startsWith('/src/') ||
    cleaned.startsWith('data:image/')
  ) {
    return cleaned;
  }
  if (!supabase) return cleaned;
  const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(cleaned);
  return data.publicUrl;
}

export async function uploadProductImageFile(
  file: File,
  folder = 'catalog'
): Promise<{ storagePath: string; publicUrl: string }> {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }

  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'catalog';
  const ext = EXT_BY_MIME[file.type] || 'jpg';
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const storagePath = `${safeFolder}/${fileName}`;

  const { error } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message || 'Image upload failed.');
  }

  const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(storagePath);
  return {
    storagePath,
    publicUrl: data.publicUrl,
  };
}

export async function deleteStorageImageFile(storagePath: string): Promise<void> {
  if (!supabase || !storagePath) return;
  // Never attempt to delete bundled /src/ or external URLs from Storage
  if (/^https?:\/\//i.test(storagePath) || storagePath.startsWith('/src/')) {
    return;
  }
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath]);
  if (error) {
    throw new Error(error.message || 'Could not remove file from storage.');
  }
}
