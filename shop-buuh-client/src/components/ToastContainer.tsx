"use client";

import { useEffect } from "react";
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

function Toast({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const Icon = ICONS[item.type];

  useEffect(() => {
    const timer = setTimeout(() => dismiss(item.id), 5000);
    return () => clearTimeout(timer);
  }, [item.id, dismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-auto flex items-start gap-3 w-full max-w-sm bg-white text-black border border-neutral-200 border-l-4 ${ACCENTS[item.type]} rounded-lg shadow-xl px-4 py-3.5`}
      role="status"
    >
      <Icon size={18} className="mt-0.5 flex-shrink-0" strokeWidth={2} />
      <p className="font-roboto text-xs leading-relaxed flex-grow whitespace-pre-line">{item.message}</p>
      <button
        onClick={() => dismiss(item.id)}
        aria-label="Cerrar notificación"
        className="text-neutral-400 hover:text-black transition-colors flex-shrink-0"
      >
        <X size={14} />
      </button>
    </motion.div>
  );
}

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none w-full max-w-sm px-4 sm:px-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((item) => (
          <Toast key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>
  );
}
