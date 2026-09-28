import { useAuthStore } from '@/store/auth.store';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface UploadedImage {
  id: string;
  url: string;
  width: number;
  height: number;
  size_bytes: number;
}

/** Validación previa en el navegador (el backend vuelve a validar el contenido real). */
export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Solo se aceptan fotos JPG, PNG o WebP';
  if (file.size > MAX_IMAGE_BYTES) return 'La foto supera los 8 MB';
  return null;
}

/**
 * Sube una foto de producto a POST /imagenes (spec 013). Usa XMLHttpRequest y
 * no fetch porque fetch no informa el progreso de subida.
 */
export function uploadImage(file: File, onProgress: (percent: number) => void): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/imagenes`);
    const { token } = useAuthStore.getState();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let body: { message?: string | string[] } | UploadedImage | null = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // respuesta vacía o no JSON
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as UploadedImage);
        return;
      }
      const raw = (body as { message?: string | string[] } | null)?.message;
      const message =
        xhr.status === 413
          ? 'La foto supera los 8 MB'
          : xhr.status === 401
            ? 'Tu sesión expiró. Inicia sesión de nuevo.'
            : (Array.isArray(raw) ? raw.join(', ') : raw) || `Error ${xhr.status}`;
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error('No se pudo conectar con el servidor'));

    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}
