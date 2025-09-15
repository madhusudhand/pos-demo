import type { Product, Category } from '../../types/pos'

const API_BASE_URL = '/data'

export const fetchProducts = async (): Promise<Product[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/products.json`)
    if (!response.ok) {
      throw new Error(`Failed to fetch products: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching products:', error)
    throw error
  }
}

export const fetchCategories = async (): Promise<Category[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/categories.json`)
    if (!response.ok) {
      throw new Error(`Failed to fetch categories: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching categories:', error)
    throw error
  }
}

export const fetchProductById = async (id: string): Promise<Product | null> => {
  try {
    const products = await fetchProducts()
    return products.find(product => product.id === id) || null
  } catch (error) {
    console.error('Error fetching product by ID:', error)
    throw error
  }
}

export const fetchProductsByCategory = async (
  categoryId: string,
): Promise<Product[]> => {
  try {
    const products = await fetchProducts()
    if (categoryId === 'all') {
      return products
    }
    return products.filter(product => product.category === categoryId)
  } catch (error) {
    console.error('Error fetching products by category:', error)
    throw error
  }
}
