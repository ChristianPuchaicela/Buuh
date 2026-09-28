'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { apiFetch, errorMessage } from '@/lib/api';
import type { Gender, Product } from '@/types/product';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, Tag, DollarSign, Package, Layers, Users, FileText, 
  Image as ImageIcon, Trash2, Save 
} from 'lucide-react';
import ImageUploader, { itemsFromUrls, type ImageItem } from './ImageUploader';

interface ProductFormProps {
  initialData?: Product; // Si recibimos esto, estamos en modo EDITAR
}

export default function ProductForm({ initialData }: ProductFormProps) {
  const { token } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const isEditing = !!initialData; // Booleano para saber el modo

  // Fotos del producto (spec 013): se suben como archivo; las URLs externas de
  // productos antiguos se muestran y se pueden quitar, pero no agregar.
  const [images, setImages] = useState<ImageItem[]>(() => itemsFromUrls(initialData?.images_urls));
  const uploading = images.some((img) => img.status === 'uploading');

  // Estado del formulario: Rellena datos si estamos editando
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    price: initialData?.price || '',
    stock: initialData?.stock || '',
    brand: initialData?.brand || '',
    size: initialData?.size || 'M',
    gender: (initialData?.gender || 'UNISEX') as Gender,
    description: initialData?.description || '',
  });

  // --- LÓGICA DE SUBMIT (CREAR O EDITAR) ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (uploading) {
      toast.info('Espera a que terminen de subirse las fotos');
      return;
    }
    const cleanImages = images.filter((img) => img.status === 'done' && img.url).map((img) => img.url as string);
    if (cleanImages.length === 0) {
      toast.error('Debes agregar al menos una foto');
      return;
    }
    setLoading(true);

    try {
      const payload = {
        name: formData.name,
        price: Number(formData.price),
        stock: Number(formData.stock),
        brand: formData.brand || 'Generico',
        size: formData.size,
        gender: formData.gender,
        description: formData.description,
        images_urls: cleanImages
      };

      // Editar: PATCH por slug (el backend identifica productos por slug; antes
      // se enviaba el id y la edición respondía 404).
      const url = isEditing
        ? `/productos/${initialData.slug}`
        : `/productos`;

      const method = isEditing ? 'PATCH' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(', ') : data.message);
      }

      toast.success(isEditing ? '¡Producto actualizado!' : '¡Producto creado!');
      router.push('/admin/products');
      router.refresh(); 

    } catch (err) {
      toast.error('Error: ' + errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // --- LÓGICA DE ELIMINAR ---
  const handleDelete = async () => {
    if (!initialData) return;
    if(!window.confirm("¿Estás seguro de ELIMINAR este producto? Esta acción no se puede deshacer.")) return;

    setLoading(true);
    try {
        const res = await apiFetch(`/productos/${initialData.slug}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) throw new Error("No se pudo eliminar");

        // Con pedidos no se borra: se desactiva y sale de la tienda (spec 016).
        const body = res.status === 200 ? await res.json().catch(() => null) : null;
        if (body?.deactivated) toast.info(body.message ?? "El producto tiene pedidos: se desactivó");
        else toast.success("Producto eliminado correctamente");
        router.push('/admin/products');
        router.refresh();
    } catch (error) {
        toast.error(errorMessage(error, 'No se pudo eliminar'));
        setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
        {/* HEADER */}
        <div className="flex items-center justify-between mb-6 md:mb-8">
            <div className="flex items-center gap-4">
                <button
                    onClick={() => router.back()}
                    aria-label="Volver"
                    className="p-2 bg-white rounded-full border shadow-sm hover:bg-neutral-100 transition"
                >
                    <ArrowLeft size={20} />
                </button>
                <div>
                    <h1 className="font-oswald text-2xl md:text-4xl uppercase tracking-tighter text-black">
                    {isEditing ? 'Editar Producto' : 'Nuevo Producto'}
                    </h1>
                    <p className="font-roboto text-xs md:text-sm text-neutral-500 uppercase tracking-widest">
                    {isEditing ? `ID: ${initialData.id.slice(0,8)}...` : 'Añadir al inventario'}
                    </p>
                </div>
            </div>
            
            {/* Botón Eliminar (Solo visible en edición) */}
            {isEditing && (
                <button 
                    onClick={handleDelete}
                    type="button"
                    className="text-red-500 hover:bg-red-50 p-3 rounded-full transition border border-transparent hover:border-red-100"
                    title="Eliminar producto"
                >
                    <Trash2 size={24} />
                </button>
            )}
        </div>
        
        <motion.form 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit} 
          className="bg-white p-6 md:p-10 rounded-2xl md:rounded-3xl shadow-lg border border-neutral-100 space-y-6 md:space-y-8"
        >
          {/* Nombre */}
          <div>
            <label htmlFor="product-name" className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
              <Tag size={14} /> Nombre del Artículo
            </label>
            <input
              id="product-name"
              type="text"
              value={formData.name}
              className="w-full bg-neutral-50 border-b-2 border-neutral-200 p-3 md:p-4 rounded-t-lg outline-none focus:border-black focus:bg-white transition-colors text-black font-oswald text-lg md:text-xl uppercase"
              required
              onChange={(e) => setFormData({...formData, name: e.target.value})} 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="product-price" className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
                <DollarSign size={14} /> Precio ($)
              </label>
              <input
                id="product-price"
                type="number"
                step="0.01"
                value={formData.price}
                className="w-full border-b-2 border-neutral-200 p-3 outline-none focus:border-black text-black font-bold font-oswald text-lg" 
                required
                onChange={(e) => setFormData({...formData, price: e.target.value})} 
              />
            </div>
            <div>
              <label htmlFor="product-stock" className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
                <Package size={14} /> Stock
              </label>
              <input
                id="product-stock"
                type="number"
                value={formData.stock}
                className="w-full border-b-2 border-neutral-200 p-3 outline-none focus:border-black text-black font-bold font-oswald text-lg" 
                required
                onChange={(e) => setFormData({...formData, stock: e.target.value})} 
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="product-brand" className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
                <Tag size={14} /> Marca
              </label>
              <input
                id="product-brand"
                type="text"
                value={formData.brand}
                className="w-full border-b-2 border-neutral-200 p-3 outline-none focus:border-black text-black" 
                required
                onChange={(e) => setFormData({...formData, brand: e.target.value})} 
              />
            </div>
            <div>
              <label htmlFor="product-size" className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
                <Layers size={14} /> Talla
              </label>
              <div className="relative">
                <select
                  id="product-size"
                  value={formData.size}
                  className="w-full border-b-2 border-neutral-200 p-3 outline-none focus:border-black text-black bg-white appearance-none"
                  onChange={(e) => setFormData({...formData, size: e.target.value})}
                >
                  <option value="XS">XS - Extra Small</option>
                  <option value="S">S - Small</option>
                  <option value="M">M - Medium</option>
                  <option value="L">L - Large</option>
                  <option value="XL">XL - Extra Large</option>
                </select>
                <div className="absolute right-0 top-4 pointer-events-none text-neutral-500 text-xs">▼</div>
              </div>
            </div>
          </div>

          {/* Género: radios reales (sr-only, no `hidden`) para que funcionen con
              teclado —Tab + flechas— y con foco visible (spec 012). */}
          <fieldset>
            <legend className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
              <Users size={14} aria-hidden="true" /> Género
            </legend>
            <div className="flex gap-4">
               {(['MASCULINO', 'FEMENINO', 'UNISEX'] as const).map((g) => (
                 <label key={g} className="flex items-center gap-2 cursor-pointer group">
                   <input
                      type="radio"
                      name="gender"
                      value={g}
                      checked={formData.gender === g}
                      className="peer sr-only"
                      onChange={(e) => setFormData({...formData, gender: e.target.value as Gender})}
                   />
                   <span
                     aria-hidden="true"
                     className={`w-4 h-4 rounded-full border-2 flex items-center justify-center peer-focus-visible:ring-2 peer-focus-visible:ring-black peer-focus-visible:ring-offset-2 ${formData.gender === g ? 'border-black' : 'border-neutral-300'}`}
                   >
                      {formData.gender === g && <span className="w-2 h-2 bg-black rounded-full" />}
                   </span>
                   <span className={`text-xs font-bold ${formData.gender === g ? 'text-black' : 'text-neutral-500 group-hover:text-neutral-600'}`}>
                     {g}
                   </span>
                 </label>
               ))}
            </div>
          </fieldset>

          {/* Descripción */}
          <div>
            <label htmlFor="product-description" className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
              <FileText size={14} /> Descripción
            </label>
            <textarea
              id="product-description"
              rows={4}
              value={formData.description}
              className="w-full bg-neutral-50 border-2 border-neutral-100 rounded-xl p-4 outline-none focus:border-black transition-colors text-black text-sm"
              onChange={(e) => setFormData({...formData, description: e.target.value})} 
            />
          </div>

          {/* Fotos (spec 013) */}
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase text-neutral-500 mb-2">
              <ImageIcon size={14} aria-hidden="true" /> Fotos del producto
            </p>
            <ImageUploader items={images} setItems={setImages} disabled={loading} />
          </div>

          <button 
            disabled={loading || uploading}
            className="w-full bg-brand text-white py-4 rounded-xl font-black uppercase tracking-[0.2em] hover:bg-brand-dark transition-all shadow-xl disabled:bg-neutral-400 flex items-center justify-center gap-2"
          >
             {loading ? 'Procesando...' : uploading ? 'Subiendo fotos...' : (
               <>
                 <Save size={18} /> {isEditing ? 'Guardar Cambios' : 'Publicar Producto'}
               </>
             )}
          </button>
        </motion.form>
    </div>
  );
}