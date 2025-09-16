import Dexie from 'dexie'
import type { Table } from 'dexie'
import type { Product, Category } from '../../types/pos'
import type { Order } from '../../types/pos'

class POSDatabase extends Dexie {
  products!: Table<Product, string>
  categories!: Table<Category, string>
  orders!: Table<Order, string>

  constructor() {
    super('posDatabase')
    this.version(1).stores({
      products: 'id, name, category',
      categories: 'id, name',
      orders: 'id, createdAt',
    })
  }
}

export const db = new POSDatabase()
