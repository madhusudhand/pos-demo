import React, { useState } from 'react'
import type { CartItem } from '../types/pos'
import { OrderSummary } from './OrderSummary'
import { XMarkIcon } from '@heroicons/react/16/solid'

interface CartProps {
  cartItems: CartItem[]
  onUpdateQuantity: (itemId: string, quantity: number) => void
  onRemoveItem: (itemId: string) => void
  onEditItem: (item: CartItem) => void
  onCheckout: () => void
}

export const Cart: React.FC<CartProps> = ({
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onEditItem,
  onCheckout,
}) => {
  const [showOrderSummary, setShowOrderSummary] = useState(false)
  const [orderNumber] = useState(() => `FT${Date.now().toString().slice(-6)}`)

  const totalAmount = cartItems.reduce((sum, item) => sum + item.totalPrice, 0)
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  const handlePayment = (method: 'cash' | 'card' | 'mobile') => {
    console.log(`Processing payment with method: ${method}`)
    // Don't close modal immediately - let user see print option
  }

  const handlePrint = () => {
    // Simulate receipt printing
    alert('Receipt printed successfully!')
    // Close modal after printing
    setShowOrderSummary(false)
    onCheckout()
  }

  const renderCustomizations = (customizations: Record<string, unknown>) => {
    const customizationEntries = Object.entries(customizations)
    if (customizationEntries.length === 0) return null

    return (
      <div className='mt-2 text-sm text-slate-600'>
        {customizationEntries.map(([key, value]) => {
          if (Array.isArray(value) && value.length > 0) {
            return (
              <div key={key} className='capitalize'>
                {key.replace('_', ' ')}: {value.join(', ')}
              </div>
            )
          } else if (typeof value === 'string' && value) {
            return (
              <div key={key} className='capitalize'>
                {key.replace('_', ' ')}: {value.replace('_', ' ')}
              </div>
            )
          }
          return null
        })}
      </div>
    )
  }

  if (cartItems.length === 0) {
    return (
      <div className='h-full flex flex-col'>
        <div className='p-6 border-b border-slate-200'>
          <h2 className='text-2xl font-bold text-slate-800'>Cart</h2>
        </div>
        <div className='flex-1 flex items-center justify-center'>
          <div className='text-center'>
            <p className='text-slate-500 text-lg'>Your cart is empty</p>
            <p className='text-slate-400 text-sm mt-2'>
              Add some items to get started
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className='h-full flex flex-col'>
      {/* Header */}
      <div className='p-6 border-b border-slate-200'>
        <h2 className='text-2xl font-bold text-slate-800'>
          Cart ({totalItems} {totalItems === 1 ? 'item' : 'items'})
        </h2>
      </div>

      {/* Cart Items */}
      <div className='flex-1 overflow-y-auto p-4'>
        <div className='space-y-4'>
          {cartItems.map(item => (
            <div
              key={item.id}
              className='bg-white rounded-lg shadow-md p-4 border border-slate-200'>
              <div className='flex justify-between items-start'>
                <div className='flex-1'>
                  <h3 className='font-semibold text-slate-800 text-lg'>
                    {item.product.name}
                  </h3>
                  <p className='text-slate-600 text-sm'>
                    ${item.product.price.toFixed(2)} each
                  </p>
                  {renderCustomizations(item.customizations)}
                </div>

                <div className='flex flex-col items-end gap-2'>
                  <button
                    onClick={() => onRemoveItem(item.id)}
                    className='text-red-500 hover:text-red-700 text-lg p-1 touch-manipulation'>
                    <XMarkIcon className='w-6 h-6' />
                  </button>
                  <p className='font-bold text-slate-800 text-lg'>
                    ${item.totalPrice.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className='flex justify-between items-center mt-4'>
                {/* Quantity Controls */}
                <div className='flex items-center gap-3'>
                  <button
                    onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                    className='w-10 h-10 bg-slate-200 rounded-lg text-lg font-bold text-slate-700 hover:bg-slate-300 touch-manipulation'>
                    −
                  </button>
                  <span className='text-xl font-bold text-slate-800 min-w-[2rem] text-center'>
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                    className='w-10 h-10 bg-slate-200 rounded-lg text-lg font-bold text-slate-700 hover:bg-slate-300 touch-manipulation'>
                    +
                  </button>
                </div>

                {/* Edit Button */}
                {item.product.customizations &&
                  item.product.customizations.length > 0 && (
                    <button
                      onClick={() => onEditItem(item)}
                      className='px-4 py-2 bg-blue-100 text-blue-700 rounded-lg font-medium hover:bg-blue-200 touch-manipulation'>
                      Edit
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer with Total and Checkout */}
      <div className='p-6 border-t border-slate-200 bg-white'>
        <div className='flex justify-between items-center mb-4'>
          <span className='text-xl font-semibold text-slate-800'>Total:</span>
          <span className='text-3xl font-bold text-slate-800'>
            ${totalAmount.toFixed(2)}
          </span>
        </div>

        <button
          onClick={() => setShowOrderSummary(true)}
          disabled={cartItems.length === 0}
          className={`w-full py-4 rounded-lg font-semibold text-lg touch-manipulation transition-all ${
            cartItems.length > 0
              ? 'bg-green-600 text-white hover:bg-green-700 shadow-md'
              : 'bg-slate-300 text-slate-500 cursor-not-allowed'
          }`}>
          Process Payment
        </button>
      </div>

      {/* Order Summary Modal */}
      {showOrderSummary && (
        <div className='fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4'>
          <div className='bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden'>
            <div className='flex justify-between items-center p-4 border-b border-slate-200'>
              <h2 className='text-xl font-bold text-slate-800'>Payment</h2>
              <button
                onClick={() => setShowOrderSummary(false)}
                className='text-slate-400 hover:text-slate-600 text-2xl p-2 touch-manipulation'>
                <XMarkIcon className='w-6 h-6' />
              </button>
            </div>
            <div className='overflow-y-auto max-h-[80vh]'>
              <OrderSummary
                cartItems={cartItems}
                onPayment={handlePayment}
                onPrint={handlePrint}
                onClose={() => setShowOrderSummary(false)}
                orderNumber={orderNumber}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
