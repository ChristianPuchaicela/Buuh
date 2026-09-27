"use client";

import { AlertCircle, RotateCw } from "lucide-react";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

/** Estado de error con "Reintentar", en vez de pantallas en blanco o cargas infinitas (spec 010). */
export default function ErrorState({ message, onRetry, className = "" }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`col-span-full py-16 px-6 border border-dashed border-neutral-200 rounded-xl flex flex-col items-center justify-center gap-4 text-center ${className}`}
    >
      <AlertCircle size={28} className="text-red-600" aria-hidden="true" />
      <p className="font-roboto text-sm text-neutral-700 max-w-sm">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 border border-black px-6 py-2 font-roboto text-[11px] font-bold uppercase tracking-[0.2em] text-black hover:bg-black hover:text-white transition-colors"
        >
          <RotateCw size={14} aria-hidden="true" /> Reintentar
        </button>
      )}
    </div>
  );
}
