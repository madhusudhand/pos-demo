import React, { useState, useEffect } from 'react'
import type { Product, Customization } from '../types/pos'

interface CustomizationModalProps {
  product: Product | null
  isOpen: boolean
  onClose: () => void
  onAddToCart: (
    product: Product,
    customizations: Record<string, unknown>,
    quantity: number,
  ) => void
}

export const CustomizationModal: React.FC<CustomizationModalProps> = ({
  product,
  isOpen,
  onClose,
  onAddToCart,
}) => {
  const [customizations, setCustomizations] = useState<Record<string, unknown>>(
    {},
  )
  const [quantity, setQuantity] = useState(1)

  useEffect(() => {
    if (product) {
      // Initialize customizations with default values
      const defaultCustomizations: Record<string, unknown> = {}
      product.customizations?.forEach(customization => {
        if (customization.type === 'multiselect') {
          defaultCustomizations[customization.id] = []
        } else if (
          customization.type === 'select' &&
          customization.options?.length
        ) {
          // Always select first option for select types (required or optional)
          defaultCustomizations[customization.id] = customization.options[0].id
        }
      })
      setCustomizations(defaultCustomizations)
      setQuantity(1)
    }
  }, [product])

  if (!isOpen || !product) return null

  const handleCustomizationChange = (
    customizationId: string,
    value: unknown,
  ) => {
    setCustomizations(prev => ({
      ...prev,
      [customizationId]: value,
    }))
  }

  const calculateTotalPrice = () => {
    let total = product.price * quantity

    product.customizations?.forEach(customization => {
      const selectedValue = customizations[customization.id]

      if (
        customization.type === 'multiselect' &&
        Array.isArray(selectedValue)
      ) {
        selectedValue.forEach(optionId => {
          const option = customization.options?.find(opt => opt.id === optionId)
          if (option) total += option.priceModifier * quantity
        })
      } else if (selectedValue) {
        const option = customization.options?.find(
          opt => opt.id === selectedValue,
        )
        if (option) total += option.priceModifier * quantity
      }
    })

    return total
  }

  const canAddToCart = () => {
    return (
      product.customizations?.every(customization => {
        if (!customization.required) return true
        const value = customizations[customization.id]
        return (
          value !== undefined &&
          value !== null &&
          (customization.type === 'multiselect'
            ? Array.isArray(value) && value.length > 0
            : value !== '')
        )
      }) ?? true
    )
  }

  const renderCustomization = (customization: Customization) => {
    const selectedValue = customizations[customization.id]

    if (customization.type === 'select') {
      return (
        <div key={customization.id} className='mb-6'>
          <label className='block text-lg font-semibold text-slate-800 mb-3'>
            {customization.name}
            {customization.required && (
              <span className='text-red-500 ml-1'>*</span>
            )}
          </label>
          <div className='grid grid-cols-1 gap-2'>
            {customization.options?.map(option => (
              <button
                key={option.id}
                onClick={() =>
                  handleCustomizationChange(customization.id, option.id)
                }
                className={`p-4 rounded-lg text-left touch-manipulation transition-all ${
                  selectedValue === option.id
                    ? 'bg-blue-600 text-white border-2 border-blue-700 shadow-md'
                    : 'bg-white text-slate-800 border-2 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                }`}>
                <div className='flex justify-between items-center'>
                  <span className='font-medium'>{option.name}</span>
                  {option.priceModifier !== 0 && (
                    <span className='text-sm'>
                      {option.priceModifier > 0 ? '+' : ''}$
                      {option.priceModifier.toFixed(2)}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )
    }

    if (customization.type === 'multiselect') {
      return (
        <div key={customization.id} className='mb-6'>
          <label className='block text-lg font-semibold text-slate-800 mb-3'>
            {customization.name}
            {customization.required && (
              <span className='text-red-500 ml-1'>*</span>
            )}
          </label>
          <div className='grid grid-cols-1 gap-2'>
            {customization.options?.map(option => {
              const isSelected =
                Array.isArray(selectedValue) &&
                selectedValue.includes(option.id)
              return (
                <button
                  key={option.id}
                  onClick={() => {
                    const currentValues = Array.isArray(selectedValue)
                      ? selectedValue
                      : []
                    const newValues = isSelected
                      ? currentValues.filter(id => id !== option.id)
                      : [...currentValues, option.id]
                    handleCustomizationChange(customization.id, newValues)
                  }}
                  className={`p-4 rounded-lg text-left touch-manipulation transition-all ${
                    isSelected
                      ? 'bg-green-600 text-white border-2 border-green-700 shadow-md'
                      : 'bg-white text-slate-800 border-2 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}>
                  <div className='flex justify-between items-center'>
                    <span className='font-medium'>{option.name}</span>
                    {option.priceModifier !== 0 && (
                      <span className='text-sm'>
                        {option.priceModifier > 0 ? '+' : ''}$
                        {option.priceModifier.toFixed(2)}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    return null
  }

  return (
    <div className='fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4'>
      <div className='bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden'>
        {/* Header */}
        <div className='p-6 border-b border-slate-200'>
          <div className='flex justify-between items-start'>
            <div>
              <h2 className='text-2xl font-bold text-slate-800'>
                {product.name}
              </h2>
              <p className='text-slate-600 mt-1'>{product.description}</p>
              <p className='text-xl font-semibold text-slate-800 mt-2'>
                Base Price: ${product.price.toFixed(2)}
              </p>
            </div>
            <button
              onClick={onClose}
              className='text-slate-400 hover:text-slate-600 text-2xl p-2 touch-manipulation'>
              ✕
            </button>
          </div>
        </div>

        {/* Customizations */}
        <div className='p-6 overflow-y-auto max-h-[50vh]'>
          {product.customizations && product.customizations.length > 0 ? (
            product.customizations.map(renderCustomization)
          ) : (
            <div className='mb-6 p-4 bg-slate-50 rounded-lg text-center'>
              <p className='text-slate-600'>
                No customizations available for this item.
              </p>
            </div>
          )}

          {/* Quantity Selector */}
          <div className='mb-6'>
            <label className='block text-lg font-semibold text-slate-800 mb-3'>
              Quantity
            </label>
            <div className='flex items-center gap-4'>
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className='w-12 h-12 bg-slate-200 rounded-lg text-xl font-bold text-slate-700 hover:bg-slate-300 touch-manipulation'>
                −
              </button>
              <span className='text-2xl font-bold text-slate-800 min-w-[3rem] text-center'>
                {quantity}
              </span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className='w-12 h-12 bg-slate-200 rounded-lg text-xl font-bold text-slate-700 hover:bg-slate-300 touch-manipulation'>
                +
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className='p-6 border-t border-slate-200'>
          <div className='flex items-center justify-between mb-4'>
            <span className='text-xl font-semibold text-slate-800'>Total:</span>
            <span className='text-2xl font-bold text-slate-800'>
              ${calculateTotalPrice().toFixed(2)}
            </span>
          </div>

          <div className='flex gap-3'>
            <button
              onClick={onClose}
              className='flex-1 py-4 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 touch-manipulation'>
              Cancel
            </button>
            <button
              onClick={() => {
                if (canAddToCart()) {
                  onAddToCart(product, customizations, quantity)
                  onClose()
                }
              }}
              disabled={!canAddToCart()}
              className={`flex-1 py-4 rounded-lg font-semibold touch-manipulation transition-all ${
                canAddToCart()
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-md'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}>
              Add to Cart
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
