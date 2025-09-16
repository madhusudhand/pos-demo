import React, { useState, useEffect } from 'react'
import type { Product } from '../types/pos'
import { offlineDataStore } from '../services/storage/OfflineDataStore'
import { CategorySelector } from './CategorySelector'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../services/storage/db'

interface ProductGridProps {
  onProductSelect: (product: Product) => void
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  onProductSelect,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const liveProducts = useLiveQuery(() => db.products.toArray(), [])

  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoading(true)
        setError(null)
        const fetchedProducts = await offlineDataStore.getProducts()
        setProducts(fetchedProducts)
      } catch (err) {
        setError('Failed to load products. Please try again.')
        console.error('Error loading products:', err)
      } finally {
        setLoading(false)
      }
    }

    loadProducts()
  }, [])

  const effectiveProducts = liveProducts ?? products
  const filteredProducts =
    selectedCategory === 'all'
      ? effectiveProducts
      : effectiveProducts.filter(
          product => product.category === selectedCategory,
        )

  if (loading) {
    return (
      <div className='h-full flex flex-col md:flex-row'>
        <CategorySelector
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
        />
        <div className='flex-1 p-4 overflow-y-auto bg-slate-50 flex items-center justify-center'>
          <div className='text-center'>
            <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4'></div>
            <p className='text-slate-600'>Loading products...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className='h-full flex flex-col md:flex-row'>
        <CategorySelector
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
        />
        <div className='flex-1 p-4 overflow-y-auto bg-slate-50 flex items-center justify-center'>
          <div className='text-center'>
            <p className='text-red-600 mb-4'>{error}</p>
            <button
              onClick={() => window.location.reload()}
              className='px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700'>
              Retry
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='h-full flex flex-col md:flex-row'>
      <CategorySelector
        selectedCategory={selectedCategory}
        onCategorySelect={setSelectedCategory}
      />

      {/* Product Grid */}
      <div className='flex-1 p-4 overflow-y-auto bg-slate-50'>
        <div className='grid grid-cols-2 lg:grid-cols-3 gap-4'>
          {filteredProducts.map(product => (
            <button
              key={product.id}
              onClick={() => onProductSelect(product)}
              disabled={product.inventory === 0}
              className={`bg-white rounded-xl shadow-md p-4 flex flex-col items-center justify-center min-h-[160px] hover:shadow-lg active:scale-95 transition-all duration-150 touch-manipulation border-2 border-transparent hover:border-blue-300 relative ${
                product.inventory === 0 ? 'opacity-50 cursor-not-allowed' : ''
              }`}>
              {/* Inventory Badge */}
              <div
                className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-semibold ${
                  product.inventory === 0
                    ? 'bg-red-100 text-red-800'
                    : product.inventory <= 5
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-green-100 text-green-800'
                }`}>
                {product.inventory === 0 ? 'Out' : product.inventory}
              </div>

              {/* Product Image Placeholder */}
              <div className='w-20 h-20 bg-slate-100 rounded-lg mb-3 flex items-center justify-center'>
                <span className='text-3xl'>{product.icon}</span>
              </div>

              {/* Product Name */}
              <h3 className='font-semibold text-sm text-slate-800 text-center leading-tight mb-1'>
                {product.name}
              </h3>

              {/* Product Price */}
              <p className='text-lg font-bold text-slate-600'>
                ${product.price.toFixed(2)}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
