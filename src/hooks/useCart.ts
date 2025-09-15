import { useState, useCallback } from 'react'
import type { CartItem, Product } from '../types/pos'

export const useCart = () => {
  const [cartItems, setCartItems] = useState<CartItem[]>([])

  // Helper function to deeply compare customizations
  const areCustomizationsEqual = useCallback(
    (
      customizations1: Record<string, unknown>,
      customizations2: Record<string, unknown>,
    ): boolean => {
      const keys1 = Object.keys(customizations1)
      const keys2 = Object.keys(customizations2)

      if (keys1.length !== keys2.length) return false

      for (const key of keys1) {
        const value1 = customizations1[key]
        const value2 = customizations2[key]

        if (Array.isArray(value1) && Array.isArray(value2)) {
          if (
            value1.length !== value2.length ||
            !value1.every((val, index) => val === value2[index])
          ) {
            return false
          }
        } else if (value1 !== value2) {
          return false
        }
      }

      return true
    },
    [],
  )

  const calculateItemPrice = useCallback(
    (
      product: Product,
      customizations: Record<string, unknown>,
      quantity: number,
    ) => {
      let basePrice = product.price

      product.customizations?.forEach(customization => {
        const selectedValue = customizations[customization.id]

        if (
          customization.type === 'multiselect' &&
          Array.isArray(selectedValue)
        ) {
          selectedValue.forEach(optionId => {
            const option = customization.options?.find(
              opt => opt.id === optionId,
            )
            if (option) basePrice += option.priceModifier
          })
        } else if (selectedValue) {
          const option = customization.options?.find(
            opt => opt.id === selectedValue,
          )
          if (option) basePrice += option.priceModifier
        }
      })

      return basePrice * quantity
    },
    [],
  )

  const addToCart = useCallback(
    (
      product: Product,
      customizations: Record<string, unknown>,
      quantity: number,
    ) => {
      setCartItems(prev => {
        // Check if an item with the same product and customizations already exists
        const existingItemIndex = prev.findIndex(
          item =>
            item.product.id === product.id &&
            areCustomizationsEqual(item.customizations, customizations),
        )

        if (existingItemIndex !== -1) {
          // Update existing item quantity
          const updatedItems = [...prev]
          const existingItem = updatedItems[existingItemIndex]
          const newQuantity = existingItem.quantity + quantity
          const newTotalPrice = calculateItemPrice(
            product,
            customizations,
            newQuantity,
          )

          updatedItems[existingItemIndex] = {
            ...existingItem,
            quantity: newQuantity,
            totalPrice: newTotalPrice,
          }

          return updatedItems
        } else {
          // Create new item
          const totalPrice = calculateItemPrice(
            product,
            customizations,
            quantity,
          )
          const newItem: CartItem = {
            id: Date.now().toString(), // Simple ID generation
            product,
            quantity,
            customizations,
            totalPrice,
          }

          return [...prev, newItem]
        }
      })
    },
    [calculateItemPrice, areCustomizationsEqual],
  )

  const updateQuantity = useCallback(
    (itemId: string, newQuantity: number) => {
      if (newQuantity <= 0) {
        removeFromCart(itemId)
        return
      }

      setCartItems(prev =>
        prev.map(item => {
          if (item.id === itemId) {
            const newTotalPrice = calculateItemPrice(
              item.product,
              item.customizations,
              newQuantity,
            )
            return { ...item, quantity: newQuantity, totalPrice: newTotalPrice }
          }
          return item
        }),
      )
    },
    [calculateItemPrice],
  )

  const removeFromCart = useCallback((itemId: string) => {
    setCartItems(prev => prev.filter(item => item.id !== itemId))
  }, [])

  const updateItem = useCallback(
    (
      itemId: string,
      product: Product,
      customizations: Record<string, unknown>,
      quantity: number,
    ) => {
      const totalPrice = calculateItemPrice(product, customizations, quantity)

      setCartItems(prev =>
        prev.map(item => {
          if (item.id === itemId) {
            return {
              ...item,
              product,
              customizations,
              quantity,
              totalPrice,
            }
          }
          return item
        }),
      )
    },
    [calculateItemPrice],
  )

  const clearCart = useCallback(() => {
    setCartItems([])
  }, [])

  const getCartTotal = useCallback(() => {
    return cartItems.reduce((total, item) => total + item.totalPrice, 0)
  }, [cartItems])

  const getItemCount = useCallback(() => {
    return cartItems.reduce((total, item) => total + item.quantity, 0)
  }, [cartItems])

  return {
    cartItems,
    addToCart,
    updateQuantity,
    removeFromCart,
    updateItem,
    clearCart,
    getCartTotal,
    getItemCount,
  }
}
