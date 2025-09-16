import Dexie from 'dexie'
import type { Table } from 'dexie'
import type { Product, Category } from '../../types/pos'
import type { Order } from '../../types/pos'

class POSDatabase extends Dexie {
  products!: Table<Product, string>
  categories!: Table<Category, string>
  orders!: Table<Order, string>
  outbox!: Table<OutboxChange, string>
  syncStatus!: Table<SyncStatusRecord, string>

  constructor() {
    super('posDatabase')
    this.version(1).stores({
      products: 'id, name, category',
      categories: 'id, name',
      orders: 'id, createdAt',
    })
    this.version(2).stores({
      products: 'id, name, category, updatedAt',
      categories: 'id, name, updatedAt',
      orders: 'id, createdAt',
      outbox: 'id, entity, op, ts',
      syncStatus: 'id',
    })
  }
}

export const db = new POSDatabase()

export type ChangeOperation = 'upsert' | 'delete'

export interface OutboxChange {
  id: string
  entity: 'product' | 'order' | 'category'
  entityId: string
  op: ChangeOperation
  payload?: unknown
  ts: number
}

export type SyncEntity = 'product' | 'category' | 'order'

export interface SyncStatusRecord {
  id: SyncEntity
  lastSyncAt?: number
  inProgress?: boolean
  error?: string | null
}
