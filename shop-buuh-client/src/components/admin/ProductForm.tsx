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
  Image as ImageIcon, Plus, Trash2, Save 
} from 'lucide-react';

interface ProductFormProps {
  initialData?: Product; // Si recibimos esto, estamos en modo EDITAR
}

export default function ProductForm({ initialData }: ProductFormProps) {
  const { token } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const isEditing = !!initialData; // Booleano para saber el modo

  // Estado de imágenes: Si editamos, usamos las del producto, si no, array vacío
  const [imageUrls, setImageUrls] = useState<string[]>(
    initialData?.images_urls?.length ? initialData.images_urls : ['']
  );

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

  // --- LÓGICA DE IMÁGENES ---
  const handleImageChange = (index: number, value: string) => {
    const newImages = [...imageUrls];
    newImages[index] = value;
    setImageUrls(newImages);
  };

  const addImageField = () => setImageUrls([...imageUrls, '']);

  const removeImageField = (index: number) => {
    if (imageUrls.length === 1) {
        setImageUrls(['']);
        return;
    }
    const newImages = imageUrls.filter((_, i) => i !== index);
    setImageUrls(newImages);
  };

  // --- LÓGICA DE SUBMIT (CREAR O EDITAR) ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const cleanImages = imageUrls.filter(url => url.trim() !== '');
    if (cleanImages.length === 0) {
        toast.error("Debes agregar al menos una imagen");
        setLoading(false);
        return;
    }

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

      // 🔄 DINÁMICO: Si editamos es PATCH + ID, si creamos es POST
      const url = isEditing
        ? `/productos/${initialData.id}`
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
      router.push('/productos');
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
        const res = await apiFetch(`/productos/${initialData.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) throw new Error("No se pudo eliminar");

        toast.success("Producto eliminado correctamente");
        router.push('/productos');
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

           {/* Imágenes */}
           <div>
            <label className="flex items-center justify-between text-xs font-black uppercase text-neutral-500 mb-2">
              <span className="flex items-center gap-2"><ImageIcon size={14} /> Galería</span>
              <button type="button" onClick={addImageField} className="text-black hover:underline flex items-center gap-1"><Plus size={14} /> Agregar</button>
            </label>
            <div className="space-y-3">
              {imageUrls.map((url, index) => (
                <div key={index} className="flex items-start gap-3">
                   <input
                    type="url"
                    value={url}
                    placeholder="https://..."
                    aria-label={`URL de la imagen ${index + 1}`}
                    onChange={(e) => handleImageChange(index, e.target.value)}
                    className="w-full border-b-2 border-neutral-200 p-3 outline-none focus:border-black text-black text-sm"
                   />
                   {url && (
                     <div className="w-10 h-10 rounded border overflow-hidden flex-shrink-0 bg-neutral-100">
                       <img src={url} alt="" className="w-full h-full object-cover" />
                     </div>
                   )}
                   <button type="button" onClick={() => removeImageField(index)} aria-label={`Quitar imagen ${index + 1}`} className="p-3 text-neutral-500 hover:text-red-500"><Trash2 size={18} /></button>
                </div>
              ))}
            </div>
          </div>

          <button 
            disabled={loading}
            className="w-full bg-brand text-white py-4 rounded-xl font-black uppercase tracking-[0.2em] hover:bg-brand-dark transition-all shadow-xl disabled:bg-neutral-400 flex items-center justify-center gap-2"
          >
             {loading ? 'Procesando...' : (
               <>
                 <Save size={18} /> {isEditing ? 'Guardar Cambios' : 'Publicar Producto'}
               </>
             )}
          </button>
        </motion.form>
    </div>
  );
}