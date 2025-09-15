import React from 'react'
import { ConnectivityStatus } from './ConnectivityStatus'

interface NavMenuProps {
  currentView: 'products' | 'cart'
  onViewChange: (view: 'products' | 'cart') => void
  cartItemCount: number
}

export const NavMenu: React.FC<NavMenuProps> = ({
  currentView,
  onViewChange,
  cartItemCount,
}) => {
  return (
    <header className='bg-white shadow-sm border-b border-slate-200 p-4'>
      <div className='flex justify-between items-center'>
        <div>
          <h1 className='text-2xl font-bold text-slate-800'>Food Truck POS</h1>
          <div className='flex gap-4 mt-1'>
            <ConnectivityStatus />
          </div>
        </div>

        {/* Mobile Navigation */}
        <div className='flex gap-2 lg:hidden'>
          <button
            onClick={() => onViewChange('products')}
            className={`px-4 py-2 rounded-lg font-semibold touch-manipulation transition-all ${
              currentView === 'products'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}>
            Menu
          </button>
          <button
            onClick={() => onViewChange('cart')}
            className={`px-4 py-2 rounded-lg font-semibold touch-manipulation relative transition-all ${
              currentView === 'cart'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}>
            Cart
            {cartItemCount > 0 && (
              <span className='absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-6 w-6 flex items-center justify-center'>
                {cartItemCount}
              </span>
            )}
          </button>
        </div>

        {/* Desktop Cart Badge */}
        <div className='hidden lg:block'>
          <button
            onClick={() => onViewChange('cart')}
            className='relative bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700 touch-manipulation transition-all shadow-md'>
            Cart ({cartItemCount})
            {cartItemCount > 0 && (
              <span className='absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-6 w-6 flex items-center justify-center'>
                {cartItemCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
