import React, { useState, useEffect } from 'react'
import { offlineDataStore } from '../services/storage/OfflineDataStore'
import type { Category } from '../types/pos'

interface CategorySelectorProps {
  selectedCategory: string
  onCategorySelect: (categoryId: string) => void
}

export const CategorySelector: React.FC<CategorySelectorProps> = ({
  selectedCategory,
  onCategorySelect,
}) => {
  const [showCategoriesPopover, setShowCategoriesPopover] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadCategories = async () => {
      try {
        setLoading(true)
        const fetchedCategories = await offlineDataStore.getCategories()
        setCategories(fetchedCategories)
      } catch (err) {
        console.error('Error loading categories:', err)
      } finally {
        setLoading(false)
      }
    }

    loadCategories()
  }, [])

  const handleCategorySelect = (categoryId: string) => {
    onCategorySelect(categoryId)
    setShowCategoriesPopover(false) // Close popover after selection on mobile
  }

  const selectedCategoryName =
    selectedCategory === 'all'
      ? 'All Items'
      : categories.find(cat => cat.id === selectedCategory)?.name || 'All Items'

  const categoryButtons = (
    <>
      <button
        onClick={() => handleCategorySelect('all')}
        disabled={loading}
        className={`w-full px-4 py-3 rounded-lg font-semibold text-sm text-left touch-manipulation transition-all ${
          selectedCategory === 'all'
            ? 'bg-blue-600 text-white shadow-md'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}>
        All Items
      </button>
      {loading ? (
        <div className='w-full px-4 py-3 text-center text-slate-500'>
          Loading categories...
        </div>
      ) : (
        categories.map(category => (
          <button
            key={category.id}
            onClick={() => handleCategorySelect(category.id)}
            className={`w-full px-4 py-3 rounded-lg font-semibold text-sm text-left touch-manipulation transition-all ${
              selectedCategory === category.id
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}>
            {category.name}
          </button>
        ))
      )}
    </>
  )

  const mobileCategoryButtons = (
    <>
      <button
        onClick={() => handleCategorySelect('all')}
        disabled={loading}
        className={`w-full px-4 py-4 rounded-lg font-semibold text-left touch-manipulation transition-all ${
          selectedCategory === 'all'
            ? 'bg-blue-600 text-white shadow-md'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}>
        All Items
      </button>
      {loading ? (
        <div className='w-full px-4 py-4 text-center text-slate-500'>
          Loading categories...
        </div>
      ) : (
        categories.map(category => (
          <button
            key={category.id}
            onClick={() => handleCategorySelect(category.id)}
            className={`w-full px-4 py-4 rounded-lg font-semibold text-left touch-manipulation transition-all ${
              selectedCategory === category.id
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}>
            {category.name}
          </button>
        ))
      )}
    </>
  )

  return (
    <>
      {/* Desktop Category Sidebar - Hidden on mobile */}
      <div className='hidden md:block w-48 bg-white border-r border-slate-200 p-4 overflow-y-auto'>
        <h3 className='text-lg font-semibold text-slate-800 mb-4'>
          Categories
        </h3>
        <div className='space-y-2'>{categoryButtons}</div>
      </div>

      {/* Mobile Category Button - Only visible on mobile */}
      <div className='md:hidden p-4 bg-white border-b border-slate-200'>
        <button
          onClick={() => setShowCategoriesPopover(true)}
          className='w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-semibold touch-manipulation transition-all shadow-md hover:bg-blue-700 flex items-center justify-between'>
          <span>{selectedCategoryName}</span>
          <span className='text-lg'>📂</span>
        </button>
      </div>

      {/* Mobile Categories Popover */}
      {showCategoriesPopover && (
        <div className='fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 sm:hidden'>
          <div className='bg-white rounded-2xl w-full max-w-sm max-h-[70vh] overflow-hidden'>
            {/* Popover Header */}
            <div className='p-6 border-b border-slate-200'>
              <div className='flex justify-between items-center'>
                <h3 className='text-xl font-semibold text-slate-800'>
                  Categories
                </h3>
                <button
                  onClick={() => setShowCategoriesPopover(false)}
                  className='text-slate-400 hover:text-slate-600 text-2xl p-2 touch-manipulation'>
                  ✕
                </button>
              </div>
            </div>

            {/* Categories List */}
            <div className='p-4 overflow-y-auto max-h-[50vh]'>
              <div className='space-y-2'>{mobileCategoryButtons}</div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
