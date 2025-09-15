import React, { useState } from 'react'
import type { CartItem } from '../types/pos'
import {
  BanknotesIcon,
  CreditCardIcon,
  PrinterIcon,
} from '@heroicons/react/16/solid'

interface OrderSummaryProps {
  cartItems: CartItem[]
  onPayment: (method: 'cash' | 'card') => void
  onPrint: () => void
  onClose?: () => void
  orderNumber: string
}

export const OrderSummary: React.FC<OrderSummaryProps> = ({
  cartItems,
  onPayment,
  onPrint,
  onClose,
  orderNumber,
}) => {
  const [paymentCompleted, setPaymentCompleted] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | null>(
    null,
  )

  const totalAmount = cartItems.reduce((sum, item) => sum + item.totalPrice, 0)
  const tax = totalAmount * 0.08 // 8% tax
  const finalTotal = totalAmount + tax

  const handlePayment = (method: 'cash' | 'card') => {
    setPaymentMethod(method)
    setPaymentCompleted(true)
    onPayment(method)
  }

  if (cartItems.length === 0) {
    return (
      <div className='p-6 text-center'>
        <div className='text-slate-400 text-lg'>No items in order</div>
      </div>
    )
  }

  return (
    <div className='p-6 bg-white border-t-4 border-blue-600'>
      {/* Order Header */}
      <div className='mb-6'>
        <h2 className='text-2xl font-bold text-slate-800'>Order Summary</h2>
        <div className='text-lg text-slate-600'>Order #{orderNumber}</div>
        <div className='text-sm text-slate-500'>
          {new Date().toLocaleString()}
        </div>
      </div>

      {/* Order Items */}
      <div className='space-y-3 mb-6 max-h-60 overflow-y-auto'>
        {cartItems.map(item => (
          <div
            key={item.id}
            className='flex justify-between items-start p-3 bg-slate-50 rounded-lg'>
            <div className='flex-1'>
              <div className='font-semibold text-slate-800'>
                {item.product.name}
              </div>
              <div className='text-sm text-slate-600'>
                Qty: {item.quantity} × ${item.product.price.toFixed(2)}
              </div>
              {Object.keys(item.customizations).length > 0 && (
                <div className='text-xs text-slate-500 mt-1'>
                  {Object.entries(item.customizations).map(([key, value]) => (
                    <div key={key}>
                      {key}:{' '}
                      {Array.isArray(value)
                        ? value.join(', ')
                        : (value as string)}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className='font-bold text-slate-800'>
              ${item.totalPrice.toFixed(2)}
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className='space-y-2 border-t border-slate-200 pt-4 mb-6'>
        <div className='flex justify-between text-lg'>
          <span>Subtotal:</span>
          <span>${totalAmount.toFixed(2)}</span>
        </div>
        <div className='flex justify-between text-lg'>
          <span>Tax (8%):</span>
          <span>${tax.toFixed(2)}</span>
        </div>
        <div className='flex justify-between text-2xl font-bold border-t border-slate-300 pt-2'>
          <span>Total:</span>
          <span>${finalTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment Section */}
      {!paymentCompleted ? (
        <div className='space-y-3'>
          <h3 className='text-lg font-semibold text-slate-800 mb-3'>
            Payment Method
          </h3>

          <button
            onClick={() => handlePayment('cash')}
            className='w-full py-4 px-6 bg-green-600 text-white rounded-lg font-semibold text-lg touch-manipulation hover:bg-green-700 transition-all shadow-md flex items-center justify-center gap-3'>
            <span className='text-2xl'>
              <BanknotesIcon className='w-6 h-6' />
            </span>
            Cash Payment
          </button>

          <button
            onClick={() => handlePayment('card')}
            className='w-full py-4 px-6 bg-blue-600 text-white rounded-lg font-semibold text-lg touch-manipulation hover:bg-blue-700 transition-all shadow-md flex items-center justify-center gap-3'>
            <span className='text-2xl'>
              <CreditCardIcon className='w-6 h-6' />
            </span>
            Card Payment
          </button>
        </div>
      ) : (
        <div className='space-y-4'>
          {/* Payment Success Message */}
          <div className='bg-green-50 border border-green-200 rounded-lg p-4 text-center'>
            <div className='text-green-600 text-2xl mb-2'>✓</div>
            <div className='text-green-800 font-semibold text-lg'>
              Payment Successful!
            </div>
            <div className='text-green-600 text-sm'>
              Paid via {paymentMethod === 'cash' ? 'Cash' : 'Card'} - $
              {finalTotal.toFixed(2)}
            </div>
          </div>

          {/* Print Button */}
          <button
            onClick={onPrint}
            className='w-full py-4 px-6 bg-slate-600 text-white rounded-lg font-semibold text-lg touch-manipulation hover:bg-slate-700 transition-all shadow-md flex items-center justify-center gap-3'>
            <span className='text-xl'>
              <PrinterIcon className='w-6 h-6' />
            </span>
            Print Receipt
          </button>

          {/* Close Button */}
          {onClose && (
            <button
              onClick={onClose}
              className='w-full py-3 px-6 bg-slate-100 text-slate-600 rounded-lg font-semibold touch-manipulation hover:bg-slate-200 transition-all border border-slate-300'>
              Close
            </button>
          )}
        </div>
      )}
    </div>
  )
}
