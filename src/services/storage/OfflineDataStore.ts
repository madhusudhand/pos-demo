import { db, type OutboxChange } from './db'
import { fetchProducts, fetchCategories } from '../api/dataApi'
import type { Product, Category, Order } from '../../types/pos'

type StoreEvent =
  | { type: 'write-queued'; entity: string; id: string }
  | { type: 'write-applied'; entity: string; id: string }
  | { type: 'error'; message: string }

export class OfflineDataStore {
  private listeners: Array<(e: StoreEvent) => void> = []

  on(listener: (e: StoreEvent) => void): () => void {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener)
    }
  }
  private emit(e: StoreEvent) {
    for (const l of this.listeners) l(e)
  }

  // Read-through caching for products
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

  private async refreshProductsInBackground(): Promise<void> {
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

  // Read-through caching for categories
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

  private async refreshCategoriesInBackground(): Promise<void> {
    const categories = await fetchCategories()
    await db.transaction('rw', db.categories, async () => {
      await db.categories.clear()
      await db.categories.bulkAdd(categories)
    })
  }

  // Automatically queues writes when offline (via outbox) and maintains referential integrity
  async saveOrder(order: Order): Promise<void> {
    await db.transaction('rw', db.orders, db.products, db.outbox, async () => {
      // Referential integrity: ensure products exist before creating order
      for (const item of order.items) {
        const exists = await db.products.get(item.productId)
        if (!exists) {
          throw new Error(`Product not found: ${item.productId}`)
        }
      }

      await db.orders.add(order)
      this.emit({ type: 'write-applied', entity: 'order', id: order.id })

      for (const item of order.items) {
        const product = await db.products.get(item.productId)
        if (!product) continue
        const newInventory = Math.max(
          0,
          (product.inventory ?? 0) - item.quantity,
        )
        if (newInventory !== product.inventory) {
          await db.products.update(product.id, { inventory: newInventory })
          this.emit({
            type: 'write-applied',
            entity: 'product',
            id: product.id,
          })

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
          this.emit({ type: 'write-queued', entity: 'product', id: product.id })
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
      this.emit({ type: 'write-queued', entity: 'order', id: order.id })
    })
  }

  async getOrders(): Promise<Order[]> {
    return db.orders.orderBy('createdAt').reverse().toArray()
  }
}

export const offlineDataStore = new OfflineDataStore()
