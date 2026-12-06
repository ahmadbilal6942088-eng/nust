import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export const EVIDENCE_BUCKET = 'host-evidence';
export function useEvidenceUrls(paths: string[]) {
  return useQuery({ queryKey: ['evidence-urls', paths], enabled: paths.length > 0, staleTime: 20 * 60 * 1000, queryFn: async () => {
    const { data, error } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrls(paths, 1800);
    if (error) throw error;
    return Object.fromEntries((data ?? []).flatMap(item => item.path && item.signedUrl ? [[item.path, item.signedUrl]] : [])) as Record<string, string>;
  } });
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Resizes a photo in the browser before upload so listings load fast on mobile data.
async function resizePhoto(file: File, maxDim: number): Promise<File> {
  if (!ACCEPTED_TYPES.includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 400_000 && file.type === 'image/jpeg') return file;
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export async function uploadHostPhoto(file: File, userId: string, category: 'bikes' | 'documents', maxDim = 1280) {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo. Export HEIC photos as JPG first.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Each photo must be smaller than 10 MB.');
  const sized = await resizePhoto(file, maxDim);
  const path = `${userId}/${category}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(EVIDENCE_BUCKET).upload(path, sized, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export const AVATARS_BUCKET = 'avatars';

// Profile photos are optional and small — resized to 512px before upload.
export async function uploadAvatar(file: File, userId: string) {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo. Export HEIC photos as JPG first.');
  if (file.size > 5 * 1024 * 1024) throw new Error('The photo must be smaller than 5 MB.');
  const sized = await resizePhoto(file, 512);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(AVATARS_BUCKET).upload(path, sized, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export async function removeAvatar(path: string | null) {
  if (!path) return;
  await supabase.storage.from(AVATARS_BUCKET).remove([path]);
}

// Signed URLs last long enough for a browsing session; the browser caches the image.
export async function getAvatarUrl(path: string) {
  const { data } = await supabase.storage.from(AVATARS_BUCKET).createSignedUrl(path, 60 * 60 * 24);
  return data?.signedUrl ?? null;
}
