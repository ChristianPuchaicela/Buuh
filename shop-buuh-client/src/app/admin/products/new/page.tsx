'use client';
import ProductForm from '@/components/admin/ProductForm';

export default function NewProductPage() {
  return (
    <main className="min-h-screen bg-neutral-50 p-4 md:p-10">
      {/* Al no pasar initialData, el formulario sabe que es modo CREAR */}
      <ProductForm /> 
    </main>
  );
}