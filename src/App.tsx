import { useState } from 'react'
import { NavMenu } from './components/NavMenu'
import { ProductOrdering } from './components/ProductOrdering'
import { useCart } from './hooks/useCart'

function App() {
  const [currentView, setCurrentView] = useState<'products' | 'cart'>(
    'products',
  )

  const { getItemCount } = useCart()

  return (
    <div className='h-screen bg-slate-50 flex flex-col'>
      <NavMenu
        currentView={currentView}
        onViewChange={setCurrentView}
        cartItemCount={getItemCount()}
      />

      <ProductOrdering currentView={currentView} />
    </div>
  )
}

export default App
