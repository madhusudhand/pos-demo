import React, { useState } from 'react'
import { ProductGrid } from './ProductGrid'
import { CustomizationModal } from './CustomizationModal'
import { Cart } from './Cart'
import { useCart } from '../hooks/useCart'
import type { Product, CartItem } from '../types/pos'
import { offlineDataStore } from '../services/storage/OfflineDataStore'
import { printJobManager } from '../services/storage/PrintJobManager'

interface ProductOrderingProps {
  currentView: 'products' | 'cart'
}

export const ProductOrdering: React.FC<ProductOrderingProps> = ({
  currentView,
}) => {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [isCustomizationModalOpen, setIsCustomizationModalOpen] =
    useState(false)
  const [editingItem, setEditingItem] = useState<CartItem | null>(null)

  const {
    cartItems,
    addToCart,
    updateQuantity,
    removeFromCart,
    updateItem,
    clearCart,
  } = useCart()

  const handleProductSelect = (product: Product) => {
    setSelectedProduct(product)
    setEditingItem(null)
    setIsCustomizationModalOpen(true)
  }

  const handleAddToCart = (
    product: Product,
    customizations: Record<string, unknown>,
    quantity: number,
  ) => {
    if (editingItem) {
      updateItem(editingItem.id, product, customizations, quantity)
      setEditingItem(null)
    } else {
      addToCart(product, customizations, quantity)
    }
    setIsCustomizationModalOpen(false)
  }

  const handleEditItem = (item: CartItem) => {
    setSelectedProduct(item.product)
    setEditingItem(item)
    setIsCustomizationModalOpen(true)
  }

  const handleCheckout = async () => {
    const items = cartItems.map(item => ({
      productId: item.product.id,
      quantity: item.quantity,
      customizations: item.customizations,
      totalPrice: item.totalPrice,
    }))
    const total = items.reduce((sum, i) => sum + i.totalPrice, 0)
    const order = {
      id: Date.now().toString(),
      items,
      total,
      createdAt: Date.now(),
    }
    try {
      await offlineDataStore.saveOrder(order)
      // enqueue a receipt print job; kitchen/bar can be added similarly based on items
      await printJobManager.enqueue(order, 'receipt', 'normal')
    } catch (e) {
      console.error('Failed to save order locally', e)
    }
    clearCart()
  }

  return (
    <>
      {/* Main Content */}
      <div className='flex-1 overflow-hidden'>
        {/* Desktop Layout */}
        <div className='hidden lg:flex h-full'>
          {/* Products Panel */}
          <div className='flex-1 border-r border-slate-200'>
            <ProductGrid onProductSelect={handleProductSelect} />
          </div>

          {/* Cart Panel */}
          <div className='w-96'>
            <Cart
              cartItems={cartItems}
              onUpdateQuantity={updateQuantity}
              onRemoveItem={removeFromCart}
              onEditItem={handleEditItem}
              onCheckout={handleCheckout}
            />
          </div>
        </div>

        {/* Mobile Layout */}
        <div className='lg:hidden h-full'>
          {currentView === 'products' ? (
            <ProductGrid onProductSelect={handleProductSelect} />
          ) : (
            <Cart
              cartItems={cartItems}
              onUpdateQuantity={updateQuantity}
              onRemoveItem={removeFromCart}
              onEditItem={handleEditItem}
              onCheckout={handleCheckout}
            />
          )}
        </div>
      </div>

      {/* Customization Modal */}
      <CustomizationModal
        product={selectedProduct}
        isOpen={isCustomizationModalOpen}
        onClose={() => {
          setIsCustomizationModalOpen(false)
          setEditingItem(null)
        }}
        onAddToCart={handleAddToCart}
      />
    </>
  )
}
