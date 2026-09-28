'use client';

import { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { apiJson, errorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import type { ShippingAddress } from '@/types/order';

type TextField = 'full_name' | 'email' | 'phone' | 'street_address' | 'reference' | 'postal_code';
type Field = TextField | 'province' | 'city';
type FieldErrors = Partial<Record<Field, string>>;
type LoadStatus = 'loading' | 'ready' | 'error';

// Orden visual de los campos: define a cuál va el foco cuando hay errores.
const FIELD_ORDER: Field[] = ['full_name', 'email', 'phone', 'province', 'city', 'street_address', 'reference', 'postal_code'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Celular (09XXXXXXXX, 10 dígitos) o fijo con código de provincia (0X XXX XXXX, 9 dígitos).
const PHONE_RE = /^0\d{8,9}$/;

interface ShippingFormProps {
  /** id del <form>: el botón "Confirmar compra" del resumen lo envía con form={formId}. */
  formId: string;
  /** Se llama solo con datos válidos, leídos en el momento del envío (spec 010). */
  onSubmit: (address: ShippingAddress) => void;
  /** Costo de envío de la ciudad elegida, o null mientras no haya ciudad. */
  onCostChange: (cost: number | null) => void;
  disabled?: boolean;
}

function validateField(field: Field, value: string): string | undefined {
  const v = value.trim();
  switch (field) {
    case 'full_name':
      return v.length >= 3 ? undefined : 'Ingresa tu nombre completo';
    case 'email':
      if (!v) return 'Ingresa tu correo electrónico';
      return EMAIL_RE.test(v) ? undefined : 'Revisa el formato del correo (ej: nombre@correo.com)';
    case 'phone': {
      if (!v) return 'Ingresa un teléfono de contacto';
      const digits = v.replace(/[\s-]/g, '');
      return PHONE_RE.test(digits) ? undefined : 'Usa 10 dígitos para celular (09…) o 9 para fijo (02…)';
    }
    case 'province':
      return v ? undefined : 'Selecciona una provincia';
    case 'city':
      return v ? undefined : 'Selecciona una ciudad o cantón';
    case 'street_address':
      return v.length >= 5 ? undefined : 'Ingresa la dirección de entrega';
    default:
      return undefined; // referencia y código postal son opcionales
  }
}

// Máximos del backend (spec 016): el navegador no deja escribir más.
const MAX_LENGTH: Record<TextField, number> = {
  full_name: 120,
  email: 254,
  phone: 20,
  street_address: 250,
  reference: 250,
  postal_code: 20,
};

const inputClass = (hasError: boolean) =>
  `w-full border px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black bg-white disabled:opacity-50 ${
    hasError ? 'border-red-600' : 'border-neutral-200'
  }`;

const labelClass = 'block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2';

export default function ShippingForm({ formId, onSubmit, onCostChange, disabled = false }: ShippingFormProps) {
  const uid = useId();
  const idFor = (field: Field) => `${uid}-${field}`;
  const errorIdFor = (field: Field) => `${uid}-${field}-error`;

  const [values, setValues] = useState<Record<TextField, string>>({
    full_name: '',
    email: '',
    phone: '',
    street_address: '',
    reference: '',
    postal_code: '',
  });
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const [provinces, setProvinces] = useState<string[]>([]);
  const [provincesStatus, setProvincesStatus] = useState<LoadStatus>('loading');
  const [provincesReload, setProvincesReload] = useState(0);

  const [cities, setCities] = useState<string[]>([]);
  const [citiesStatus, setCitiesStatus] = useState<LoadStatus | 'idle'>('idle');

  const [shippingCost, setShippingCost] = useState<number | null>(null);
  const [costStatus, setCostStatus] = useState<LoadStatus | 'idle'>('idle');

  // Provincias: al montar y al pulsar "Reintentar".
  useEffect(() => {
    let cancelled = false;
    apiJson<string[]>('/envios/provincias')
      .then((data) => {
        if (cancelled) return;
        setProvinces(data);
        setProvincesStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setProvincesStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [provincesReload]);

  const loadCities = async (prov: string) => {
    setCitiesStatus('loading');
    try {
      const data = await apiJson<string[]>(`/envios/ciudades?province=${encodeURIComponent(prov)}`);
      setCities(data);
      setCitiesStatus('ready');
    } catch {
      setCitiesStatus('error');
    }
  };

  const loadCost = async (prov: string, c: string) => {
    setCostStatus('loading');
    try {
      const data = await apiJson<{ cost: number }>(
        `/envios/costo?province=${encodeURIComponent(prov)}&city=${encodeURIComponent(c)}`
      );
      setShippingCost(Number(data.cost));
      setCostStatus('ready');
      onCostChange(Number(data.cost));
    } catch (err) {
      setCostStatus('error');
      onCostChange(null);
      setErrors((prev) => ({ ...prev, city: errorMessage(err, 'No se pudo calcular el costo de envío') }));
    }
  };

  const user = useAuthStore((s) => s.user);

  // Restaurar datos guardados antes de iniciar sesión o autocompletar con usuario autenticado
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('buuh-pending-address');
      if (saved) {
        const parsed = JSON.parse(saved) as ShippingAddress;
        setValues({
          full_name: parsed.full_name || '',
          email: parsed.email || '',
          phone: parsed.phone || '',
          street_address: parsed.street_address || '',
          reference: parsed.reference || '',
          postal_code: parsed.postal_code || '',
        });
        if (parsed.province) {
          setProvince(parsed.province);
          loadCities(parsed.province);
          if (parsed.city) {
            setCity(parsed.city);
            loadCost(parsed.province, parsed.city);
          }
        }
        return;
      }
    } catch {}

    if (user) {
      setValues((prev) => ({
        ...prev,
        full_name: prev.full_name || user.full_name || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const clearErrorIfFixed = (field: Field, value: string) => {
    if (errors[field] && !validateField(field, value)) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const field = e.target.name as TextField;
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    clearErrorIfFixed(field, e.target.value);
  };

  const handleBlur = (field: Field, value: string) => {
    setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
  };

  const handleProvinceChange = (value: string) => {
    setProvince(value);
    setCity('');
    setCities([]);
    setShippingCost(null);
    setCostStatus('idle');
    onCostChange(null);
    clearErrorIfFixed('province', value);
    if (value) {
      loadCities(value);
    } else {
      setCitiesStatus('idle');
    }
  };

  const handleCityChange = (value: string) => {
    setCity(value);
    setShippingCost(null);
    onCostChange(null);
    setErrors((prev) => ({ ...prev, city: undefined }));
    if (value) {
      loadCost(province, value);
    } else {
      setCostStatus('idle');
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const all: Record<Field, string> = { ...values, province, city };
    const nextErrors: FieldErrors = {};
    for (const field of FIELD_ORDER) {
      const message = validateField(field, all[field]);
      if (message) nextErrors[field] = message;
    }
    if (costStatus !== 'ready' && !nextErrors.city && city) {
      nextErrors.city = 'Espera a que se calcule el costo de envío';
    }
    setErrors(nextErrors);

    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstInvalid) {
      document.getElementById(idFor(firstInvalid))?.focus();
      return;
    }

    onSubmit({
      full_name: values.full_name.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.replace(/[\s-]/g, ''),
      street_address: values.street_address.trim(),
      reference: values.reference.trim() || undefined,
      postal_code: values.postal_code.trim() || undefined,
      province,
      city,
    });
  };

  const fieldA11y = (field: Field) => ({
    id: idFor(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? errorIdFor(field) : undefined,
  });

  const fieldError = (field: Field) =>
    errors[field] ? (
      <p id={errorIdFor(field)} className="mt-2 font-roboto text-xs text-red-600">
        {errors[field]}
      </p>
    ) : null;

  const textInput = (field: TextField, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={idFor(field)} className={labelClass}>
        {label}
      </label>
      <input
        maxLength={MAX_LENGTH[field]}
        {...props}
        {...fieldA11y(field)}
        name={field}
        value={values[field]}
        onChange={handleTextChange}
        onBlur={(e) => handleBlur(field, e.target.value)}
        disabled={disabled}
        className={inputClass(!!errors[field])}
      />
      {fieldError(field)}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-neutral-200 rounded-lg p-8 bg-neutral-50/50"
    >
      <h2 className="font-oswald text-2xl uppercase mb-6 text-black">Información de Envío</h2>

      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        {textInput('full_name', 'Nombre Completo *', {
          type: 'text',
          autoComplete: 'name',
          placeholder: 'Ej: Juan Pérez',
        })}
        {textInput('email', 'Correo Electrónico *', {
          type: 'email',
          autoComplete: 'email',
          inputMode: 'email',
          placeholder: 'Ej: juan@example.com',
        })}
        {textInput('phone', 'Teléfono *', {
          type: 'tel',
          autoComplete: 'tel',
          inputMode: 'tel',
          placeholder: 'Ej: 0987654321',
        })}

        {/* Provincia */}
        <div>
          <label htmlFor={idFor('province')} className={labelClass}>
            Provincia *
          </label>
          <select
            {...fieldA11y('province')}
            name="province"
            autoComplete="address-level1"
            value={province}
            onChange={(e) => handleProvinceChange(e.target.value)}
            onBlur={(e) => handleBlur('province', e.target.value)}
            disabled={disabled || provincesStatus !== 'ready'}
            className={inputClass(!!errors.province)}
          >
            <option value="">
              {provincesStatus === 'loading' ? 'Cargando...' : 'Selecciona una provincia'}
            </option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {fieldError('province')}
          {provincesStatus === 'error' && (
            <p role="alert" className="mt-2 font-roboto text-xs text-red-600">
              No se pudieron cargar las provincias.{' '}
              <button
                type="button"
                onClick={() => {
                  setProvincesStatus('loading');
                  setProvincesReload((n) => n + 1);
                }}
                className="underline font-bold"
              >
                Reintentar
              </button>
            </p>
          )}
        </div>

        {/* Ciudad/Cantón */}
        <div>
          <label htmlFor={idFor('city')} className={labelClass}>
            Ciudad/Cantón *
          </label>
          <select
            {...fieldA11y('city')}
            name="city"
            autoComplete="address-level2"
            value={city}
            onChange={(e) => handleCityChange(e.target.value)}
            onBlur={(e) => handleBlur('city', e.target.value)}
            disabled={disabled || !province || citiesStatus !== 'ready'}
            className={inputClass(!!errors.city)}
          >
            <option value="">
              {citiesStatus === 'loading'
                ? 'Cargando...'
                : province
                  ? 'Selecciona una ciudad'
                  : 'Selecciona provincia primero'}
            </option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {fieldError('city')}
          {citiesStatus === 'error' && (
            <p role="alert" className="mt-2 font-roboto text-xs text-red-600">
              No se pudieron cargar las ciudades.{' '}
              <button type="button" onClick={() => loadCities(province)} className="underline font-bold">
                Reintentar
              </button>
            </p>
          )}
        </div>

        {textInput('street_address', 'Dirección *', {
          type: 'text',
          autoComplete: 'address-line1',
          placeholder: 'Ej: Calle Principal 123, Apto 4B',
        })}
        {textInput('reference', 'Referencias (Opcional)', {
          type: 'text',
          autoComplete: 'address-line2',
          placeholder: 'Ej: Cerca del parque, casa azul',
        })}
        {textInput('postal_code', 'Código Postal (Opcional)', {
          type: 'text',
          autoComplete: 'postal-code',
          inputMode: 'numeric',
          placeholder: 'Ej: 170101',
        })}

        {/* Costo de Envío */}
        {province && city && costStatus !== 'error' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white border border-green-200 rounded p-4"
            aria-live="polite"
          >
            <p className="font-roboto text-xs text-neutral-600 uppercase tracking-widest mb-2">Costo de Envío</p>
            <p className="font-oswald text-2xl text-green-700">
              {costStatus === 'loading' || shippingCost === null ? 'Calculando...' : `$${shippingCost.toFixed(2)}`}
            </p>
          </motion.div>
        )}
      </form>
    </motion.div>
  );
}
