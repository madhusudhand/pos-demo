export interface Product {
  id: string
  name: string
  price: number
  category: string
  icon: string
  description?: string
  customizations?: Customization[]
  inventory: number
  updatedAt?: number
}

export interface Customization {
  id: string
  name: string
  type: 'select' | 'multiselect' | 'text' | 'number'
  required: boolean
  options?: CustomizationOption[]
  priceModifier?: number
}

export interface CustomizationOption {
  id: string
  name: string
  priceModifier: number
}

export interface CartItem {
  id: string
  product: Product
  quantity: number
  customizations: Record<string, unknown>
  totalPrice: number
}

export interface Category {
  id: string
  name: string
  color: string
  updatedAt?: number
}

export interface OrderItem {
  productId: string
  quantity: number
  customizations: Record<string, unknown>
  totalPrice: number
}

export interface Order {
  id: string
  items: OrderItem[]
  total: number
  createdAt: number
}
