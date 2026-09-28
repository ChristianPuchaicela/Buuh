'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Edit, Plus, Search, Package } from 'lucide-react';
import { apiJson } from '@/lib/api';
import ErrorState from '@/components/ErrorState';
import type { Product } from '@/types/product';

import { imageSrc } from '@/lib/image-src';
// El acceso de admin lo verifica app/admin/layout.tsx.
export default function AdminProductsList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiJson<Product[]>(`/productos`)
      .then((data) => {
        if (cancelled) return;
        setProducts(data);
        setStatus('ready');
      })
      .catch((error) => {
        console.error(error);
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Filtrado simple por nombre
  const filteredProducts = products.filter((p) => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p role="status" className="font-oswald animate-pulse text-neutral-500">CARGANDO INVENTARIO...</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex items-center justify-center min-h-screen p-6">
        <ErrorState
          message="No pudimos cargar el inventario."
          onRetry={() => {
            setStatus('loading');
            setReloadKey((k) => k + 1);
          }}
          className="bg-white max-w-lg"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-oswald text-3xl uppercase">Inventario</h1>
            <p className="font-roboto text-xs text-neutral-500 uppercase tracking-widest">
              Gestiona tus {products.length} productos
            </p>
          </div>
          
          <Link 
            href="/admin/products/new"
            className="bg-black text-white px-6 py-3 rounded-lg font-oswald uppercase text-sm tracking-wider flex items-center gap-2 hover:bg-neutral-800 transition"
          >
            <Plus size={18} /> Nuevo Producto
          </Link>
        </div>

        {/* BARRA DE BÚSQUEDA */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-neutral-100 mb-6 flex items-center gap-3">
            <Search size={20} className="text-neutral-500" />
            <input 
                type="text" 
                placeholder="Buscar producto por nombre..." 
                aria-label="Buscar producto por nombre"
                className="w-full outline-none font-roboto text-sm"
                onChange={(e) => setSearchTerm(e.target.value)}
            />
        </div>

        {/* TABLA DE PRODUCTOS */}
        <div className="bg-white rounded-xl shadow-sm border border-neutral-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-neutral-50 border-b border-neutral-100">
                <tr>
                  <th className="p-4 font-black uppercase text-[10px] tracking-widest text-neutral-500">Producto</th>
                  <th className="p-4 font-black uppercase text-[10px] tracking-widest text-neutral-500">Precio</th>
                  <th className="p-4 font-black uppercase text-[10px] tracking-widest text-neutral-500">Stock</th>
                  <th className="p-4 font-black uppercase text-[10px] tracking-widest text-neutral-500">Género</th>
                  <th className="p-4 font-black uppercase text-[10px] tracking-widest text-neutral-500 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-neutral-50 transition">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded bg-neutral-100 overflow-hidden flex-shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element -- migración a next/image fuera de esta spec */}
                            <img 
                                src={imageSrc(product.images_urls?.[0])} 
                                alt={product.name}
                                className="w-full h-full object-cover" 
                            />
                        </div>
                        <div>
                            <p className="font-oswald text-sm uppercase font-bold">{product.name}</p>
                            <p className="font-roboto text-[10px] text-neutral-500">{product.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-roboto text-sm font-bold">
                        ${Number(product.price).toFixed(2)}
                    </td>
                    <td className="p-4">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${product.stock > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            {product.stock > 0 ? `${product.stock} unid.` : 'Agotado'}
                        </span>
                    </td>
                    <td className="p-4 font-roboto text-xs text-neutral-600">
                        {product.gender}
                    </td>
                    <td className="p-4 text-right">
                      <Link 
                        href={`/admin/products/${product.slug}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 hover:bg-black hover:text-white transition"
                        title="Editar"
                      >
                        <Edit size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {filteredProducts.length === 0 && (
                <div className="p-10 text-center text-neutral-500 flex flex-col items-center">
                    <Package size={40} className="mb-2 opacity-20" />
                    <p className="text-sm uppercase tracking-widest">No se encontraron productos</p>
                </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}