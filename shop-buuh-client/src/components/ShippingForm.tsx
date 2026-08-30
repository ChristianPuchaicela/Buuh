'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { apiFetch } from '@/lib/api';

interface ShippingFormProps {
  onShippingChange: (address: any, cost: number) => void;
  loading?: boolean;
}

export default function ShippingForm({ onShippingChange, loading = false }: ShippingFormProps) {
  const [provinces, setProvinces] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [shippingCost, setShippingCost] = useState(0);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    street_address: '',
    reference: '',
    postal_code: '',
  });
  const [error, setError] = useState('');
  const [loadingProvinces, setLoadingProvinces] = useState(true);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingCost, setLoadingCost] = useState(false);

  // Cargar provincias
  useEffect(() => {
    const fetchProvinces = async () => {
      try {
        const res = await apiFetch(`/shipping/provinces`);
        if (res.ok) {
          const data = await res.json();
          setProvinces(data);
        }
      } catch (error) {
        console.error('Error cargando provincias:', error);
        setError('No se pudieron cargar las provincias');
      } finally {
        setLoadingProvinces(false);
      }
    };
    fetchProvinces();
  }, []);

  // Cargar ciudades cuando cambia la provincia
  useEffect(() => {
    if (selectedProvince) {
      const fetchCities = async () => {
        setLoadingCities(true);
        try {
          const res = await apiFetch(
            `/shipping/cities?province=${encodeURIComponent(selectedProvince)}`
          );
          if (res.ok) {
            const data = await res.json();
            setCities(data);
            setSelectedCity(''); // Reset city
            setShippingCost(0);
          }
        } catch (error) {
          console.error('Error cargando ciudades:', error);
          setError('No se pudieron cargar las ciudades');
        } finally {
          setLoadingCities(false);
        }
      };
      fetchCities();
    }
  }, [selectedProvince]);

  // Obtener costo de envío cuando cambia la ciudad
  useEffect(() => {
    if (selectedProvince && selectedCity) {
      const fetchCost = async () => {
        setLoadingCost(true);
        try {
          const res = await apiFetch(
            `/shipping/cost?province=${encodeURIComponent(
              selectedProvince
            )}&city=${encodeURIComponent(selectedCity)}`
          );
          if (res.ok) {
            const data = await res.json();
            setShippingCost(data.cost);
          }
        } catch (error) {
          console.error('Error obteniendo costo:', error);
          setError('No se pudo obtener el costo de envío');
        } finally {
          setLoadingCost(false);
        }
      };
      fetchCost();
    }
  }, [selectedProvince, selectedCity]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = () => {
    if (!selectedProvince || !selectedCity) {
      setError('Selecciona provincia y ciudad');
      return;
    }

    if (!formData.full_name || !formData.email || !formData.phone || !formData.street_address) {
      setError('Completa todos los campos requeridos');
      return;
    }

    const address = {
      ...formData,
      province: selectedProvince,
      city: selectedCity,
    };

    onShippingChange(address, shippingCost);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-neutral-200 rounded-lg p-8 bg-neutral-50/50"
    >
      <h2 className="font-oswald text-2xl uppercase mb-6 text-black">Información de Envío</h2>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded p-4 mb-6 text-red-600 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-5">
        {/* Nombre Completo */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Nombre Completo *
          </label>
          <input
            type="text"
            name="full_name"
            value={formData.full_name}
            onChange={handleInputChange}
            placeholder="Ej: Juan Pérez"
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black"
          />
        </div>

        {/* Email */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Correo Electrónico *
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleInputChange}
            placeholder="Ej: juan@example.com"
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black"
          />
        </div>

        {/* Teléfono */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Teléfono *
          </label>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleInputChange}
            placeholder="Ej: 0987654321"
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black"
          />
        </div>

        {/* Provincia */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Provincia *
          </label>
          <select
            value={selectedProvince}
            onChange={e => setSelectedProvince(e.target.value)}
            disabled={loadingProvinces}
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm disabled:opacity-50 text-black"
          >
            <option value="">
              {loadingProvinces ? 'Cargando...' : 'Selecciona una provincia'}
            </option>
            {provinces.map(p => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {/* Ciudad/Cantón */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Ciudad/Cantón *
          </label>
          <select
            value={selectedCity}
            onChange={e => setSelectedCity(e.target.value)}
            disabled={!selectedProvince || loadingCities}
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm disabled:opacity-50 text-black"
          >
            <option value="">
              {loadingCities ? 'Cargando...' : selectedProvince ? 'Selecciona una ciudad' : 'Selecciona provincia primero'}
            </option>
            {cities.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Dirección */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Dirección *
          </label>
          <input
            type="text"
            name="street_address"
            value={formData.street_address}
            onChange={handleInputChange}
            placeholder="Ej: Calle Principal 123, Apto 4B"
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black"
          />
        </div>

        {/* Referencias */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Referencias (Opcional)
          </label>
          <input
            type="text"
            name="reference"
            value={formData.reference}
            onChange={handleInputChange}
            placeholder="Ej: Cerca del parque, casa azul"
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black"
          />
        </div>

        {/* Código Postal */}
        <div>
          <label className="block font-roboto text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600 mb-2">
            Código Postal (Opcional)
          </label>
          <input
            type="text"
            name="postal_code"
            value={formData.postal_code}
            onChange={handleInputChange}
            placeholder="Ej: 170101"
            className="w-full border border-neutral-200 px-4 py-3 focus:outline-none focus:border-black transition font-roboto text-sm text-black"
          />
        </div>

        {/* Costo de Envío */}
        {selectedProvince && selectedCity && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white border border-green-200 rounded p-4"
          >
            <p className="font-roboto text-xs text-neutral-600 uppercase tracking-widest mb-2">
              Costo de Envío
            </p>
            <p className="font-oswald text-2xl text-green-600">
              {loadingCost ? 'Calculando...' : `$${shippingCost.toFixed(2)}`}
            </p>
          </motion.div>
        )}

        {/* Botón */}
        <button
          onClick={handleSubmit}
          disabled={loading || loadingCost || !selectedProvince || !selectedCity}
          className="w-full bg-black text-white py-3 font-oswald text-sm uppercase tracking-wider hover:bg-neutral-900 disabled:opacity-50 transition text-black"
        >
          {loading ? 'Procesando...' : 'Continuar con el Pago'}
        </button>
      </div>
    </motion.div>
  );
}
