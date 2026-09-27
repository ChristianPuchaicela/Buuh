'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ProductForm from '@/components/admin/ProductForm';
import { toast } from '@/store/toast.store';
import { apiFetch } from '@/lib/api';

export default function EditProductPage() {
  const { id } = useParams(); // Obtenemos el ID de la URL
  const router = useRouter();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        // Usamos la variable de entorno correcta
        const res = await apiFetch(`/productos/${id}`);
        
        if (!res.ok) throw new Error('Producto no encontrado');
        
        const data = await res.json();
        setProduct(data);
      } catch (error) {
        console.error(error);
        toast.error('Error cargando el producto o no existe');
        router.push('/admin/products');
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchProduct();
  }, [id, router]);

  if (loading) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-neutral-50">
            <p className="font-oswald animate-pulse tracking-widest text-neutral-500">CARGANDO DATOS...</p>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 p-4 md:p-10">
      {/* Si hay producto, mostramos el formulario en modo EDICIÓN */}
      {product && <ProductForm initialData={product} />}
    </div>
  );
}