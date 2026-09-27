"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToastStore, ToastItem } from "@/store/toast.store";

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const ACCENTS = {
  success: "border-l-black",
  error: "border-l-red-600",
  info: "border-l-neutral-400",
};

const DURATION_MS = 5000;

function Toast({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const Icon = ICONS[item.type];

  // Pausa con mouse encima o foco dentro (spec 012, WCAG 2.2.1): el toast no
  // desaparece mientras alguien lo está leyendo o interactuando con él.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remainingRef = useRef(DURATION_MS);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => dismiss(item.id), remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(1000, remainingRef.current - (Date.now() - startedAt));
    };
  }, [paused, item.id, dismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      className={`pointer-events-auto flex items-start gap-3 w-full max-w-sm bg-white text-black border border-neutral-200 border-l-4 ${ACCENTS[item.type]} rounded-lg shadow-xl px-4 py-3.5`}
      // Errores: alert (interrumpe al lector de pantalla). Éxito/info: status (cortés).
      role={item.type === "error" ? "alert" : "status"}
    >
      <Icon size={18} className="mt-0.5 flex-shrink-0" strokeWidth={2} aria-hidden="true" />
      <p className="font-roboto text-xs leading-relaxed flex-grow whitespace-pre-line">{item.message}</p>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Cerrar notificación"
        className="p-1.5 -m-1.5 text-neutral-500 hover:text-black transition-colors flex-shrink-0"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </motion.div>
  );
}

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div className="fixed bottom-6 inset-x-4 sm:inset-x-auto sm:right-6 z-[100] flex flex-col items-end gap-2 pointer-events-none sm:w-full sm:max-w-sm">
      <AnimatePresence mode="popLayout">
        {toasts.map((item) => (
          <Toast key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>
  );
}
