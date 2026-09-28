'use client';

import { useId } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, ImagePlus, X } from 'lucide-react';
import { imageSrc, isUploadedImage } from '@/lib/image-src';
import { uploadImage, validateImageFile } from '@/lib/upload-image';

export interface ImageItem {
  key: string;
  /** Ruta /imagenes/<id> (subida) o URL externa (productos antiguos). null mientras sube o si falló. */
  url: string | null;
  preview: string;
  status: 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
  name?: string;
}

/** Ítems iniciales a partir de las URLs guardadas del producto. */
export function itemsFromUrls(urls: string[] | undefined): ImageItem[] {
  return (urls ?? []).map((url) => ({ key: url, url, preview: imageSrc(url), status: 'done', progress: 100 }));
}

interface ImageUploaderProps {
  items: ImageItem[];
  setItems: React.Dispatch<React.SetStateAction<ImageItem[]>>;
  disabled?: boolean;
}

/**
 * Fotos del producto (spec 013): subir varias, ver progreso, quitar y
 * reordenar. La primera es la portada. Un error en una foto no afecta a las demás.
 */
export default function ImageUploader({ items, setItems, disabled = false }: ImageUploaderProps) {
  const inputId = useId();
  const helpId = `${inputId}-ayuda`;

  const patch = (key: string, changes: Partial<ImageItem>) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...changes } : it)));

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview = URL.createObjectURL(file);
      const invalid = validateImageFile(file);
      setItems((prev) => [
        ...prev,
        { key, url: null, preview, status: invalid ? 'error' : 'uploading', progress: 0, error: invalid ?? undefined, name: file.name },
      ]);
      if (invalid) continue;

      uploadImage(file, (progress) => patch(key, { progress }))
        .then((uploaded) => patch(key, { status: 'done', url: uploaded.url, progress: 100 }))
        .catch((error: Error) => patch(key, { status: 'error', error: error.message }));
    }
  };

  const remove = (key: string) =>
    setItems((prev) => {
      const item = prev.find((it) => it.key === key);
      if (item?.preview.startsWith('blob:')) URL.revokeObjectURL(item.preview);
      return prev.filter((it) => it.key !== key);
    });

  const move = (index: number, delta: -1 | 1) =>
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p id={helpId} className="font-roboto text-xs text-neutral-500">
          JPG, PNG o WebP, hasta 8 MB cada una. La primera es la portada.
        </p>
        {/* Input real (sr-only): enfocable con Tab; el label es el botón visible. */}
        <label
          htmlFor={inputId}
          className={`inline-flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg font-roboto text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-neutral-800 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black has-[:focus-visible]:ring-offset-2 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <ImagePlus size={16} aria-hidden="true" /> Agregar fotos
          <input
            id={inputId}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-describedby={helpId}
            disabled={disabled}
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = ''; // permite volver a elegir el mismo archivo
            }}
          />
        </label>
      </div>

      {items.length === 0 ? (
        <p className="border-2 border-dashed border-neutral-200 rounded-xl py-10 text-center font-roboto text-sm text-neutral-500">
          Todavía no hay fotos. Agrega al menos una.
        </p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {items.map((item, index) => {
            const label = item.name ?? `Foto ${index + 1}`;
            return (
              <li key={item.key} className="relative border border-neutral-200 rounded-lg overflow-hidden bg-neutral-50">
                <div className="relative aspect-[3/4]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- vista previa blob: o imagen del API */}
                  <img src={item.preview} alt={`Vista previa: ${label}`} className="w-full h-full object-cover" />

                  {index === 0 && item.status === 'done' && (
                    <span className="absolute top-2 left-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded">
                      Portada
                    </span>
                  )}
                  {item.url && !isUploadedImage(item.url) && (
                    <span className="absolute bottom-2 left-2 bg-white/90 text-neutral-700 text-[10px] font-bold uppercase px-2 py-1 rounded">
                      Link externo
                    </span>
                  )}

                  {item.status === 'uploading' && (
                    <div className="absolute inset-0 bg-white/70 flex flex-col items-center justify-center gap-2 px-4" role="status">
                      <span className="font-roboto text-xs font-bold text-black">Subiendo {item.progress}%</span>
                      <div className="w-full h-1.5 bg-neutral-200 rounded" aria-hidden="true">
                        <div className="h-full bg-brand rounded transition-all" style={{ width: `${item.progress}%` }} />
                      </div>
                    </div>
                  )}

                  {item.status === 'error' && (
                    <div className="absolute inset-0 bg-red-50/95 flex flex-col items-center justify-center gap-2 p-3 text-center" role="alert">
                      <AlertCircle size={20} className="text-red-600" aria-hidden="true" />
                      <span className="font-roboto text-[11px] text-red-700">{item.error}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between px-2 py-1.5 bg-white">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label={`Mover ${label} a la izquierda`}
                      className="p-1.5 rounded hover:bg-neutral-100 disabled:opacity-30"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === items.length - 1}
                      aria-label={`Mover ${label} a la derecha`}
                      className="p-1.5 rounded hover:bg-neutral-100 disabled:opacity-30"
                    >
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.key)}
                    aria-label={`Quitar ${label}`}
                    className="p-1.5 rounded text-neutral-500 hover:text-red-600 hover:bg-red-50"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
