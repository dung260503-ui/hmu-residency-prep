import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

let browserClient: SupabaseClient | null = null;

// Safe storage adapter that survives iOS Safari/PWA transient storage quirks without throwing
const safeBrowserStorage =
  typeof window !== 'undefined'
    ? {
        getItem: (key: string): string | null => {
          try {
            return window.localStorage.getItem(key);
          } catch {
            return null;
          }
        },
        setItem: (key: string, value: string): void => {
          try {
            window.localStorage.setItem(key, value);
          } catch {
            // Ignore QuotaExceededError so auth flow never crashes
          }
        },
        removeItem: (key: string): void => {
          try {
            window.localStorage.removeItem(key);
          } catch {
            // Ignore
          }
        },
      }
    : undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        storage: safeBrowserStorage,
      },
    });
  }
  return browserClient;
}

/**
 * Tải ảnh y khoa lên Supabase Storage bucket `medical-images`.
 * Nếu chưa cấu hình Supabase hoặc chưa đăng nhập, tự động chuyển đổi sang Data URL nén để dùng ngay ở chế độ Local.
 */
export async function uploadMedicalImage(file: File, userId?: string): Promise<string> {
  const client = getSupabaseClient();
  if (client && userId) {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const path = `${userId}/${safeName}`;
    const { error } = await client.storage.from('medical-images').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (!error) {
      const { data } = client.storage.from('medical-images').getPublicUrl(path);
      if (data?.publicUrl) return data.publicUrl;
    }
  }

  // Fallback local Data URL
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc file hình ảnh.'));
    reader.readAsDataURL(file);
  });
}
