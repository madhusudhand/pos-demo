import { db, type OutboxChange } from './db'
import { fetchProducts, fetchCategories } from '../api/dataApi'
import type { Product, Category, Order } from '../../types/pos'

export class DataManager {
  async getProducts(): Promise<Product[]> {
    const cached = await db.products.toArray()
    if (cached.length > 0) {
      this.refreshProductsInBackground().catch(() => {})
      return cached
    }
    const products = await fetchProducts()
    await db.transaction('rw', db.products, async () => {
      await db.products.clear()
      await db.products.bulkAdd(products)
    })
    return products
  }

  async refreshProductsInBackground(): Promise<void> {
    const productsFromApi = await fetchProducts()
    await db.transaction('rw', db.products, async () => {
      for (const apiProduct of productsFromApi) {
        const existing = await db.products.get(apiProduct.id)
        const merged: Product = existing
          ? { ...apiProduct, inventory: existing.inventory }
          : apiProduct
        await db.products.put(merged)
      }
    })
  }

  async getCategories(): Promise<Category[]> {
    const cached = await db.categories.toArray()
    if (cached.length > 0) {
      this.refreshCategoriesInBackground().catch(() => {})
      return cached
    }
    const categories = await fetchCategories()
    await db.transaction('rw', db.categories, async () => {
      await db.categories.clear()
      await db.categories.bulkAdd(categories)
    })
    return categories
  }

  async refreshCategoriesInBackground(): Promise<void> {
    const categories = await fetchCategories()
    await db.transaction('rw', db.categories, async () => {
      await db.categories.clear()
      await db.categories.bulkAdd(categories)
    })
  }

  async saveOrder(order: Order): Promise<void> {
    await db.transaction('rw', db.orders, db.products, db.outbox, async () => {
      await db.orders.add(order)
      for (const item of order.items) {
        const product = await db.products.get(item.productId)
        if (product) {
          const newInventory = Math.max(
            0,
            (product.inventory ?? 0) - item.quantity,
          )
          if (newInventory !== product.inventory) {
            await db.products.update(product.id, { inventory: newInventory })
            const change: OutboxChange = {
              id: `${Date.now()}-${product.id}`,
              entity: 'product',
              entityId: product.id,
              op: 'upsert',
              payload: {
                ...product,
                inventory: newInventory,
                updatedAt: Date.now(),
              },
              ts: Date.now(),
            }
            await db.outbox.put(change)
          }
        }
      }
      const orderChange: OutboxChange = {
        id: `${Date.now()}-order-${order.id}`,
        entity: 'order',
        entityId: order.id,
        op: 'upsert',
        payload: order,
        ts: Date.now(),
      }
      await db.outbox.put(orderChange)
    })
  }

  async getOrders(): Promise<Order[]> {
    return db.orders.orderBy('createdAt').reverse().toArray()
  }
}

export const dataManager = new DataManager()
