import {
  db,
  type OutboxChange,
  type SyncStatusRecord,
  type SyncEntity,
} from './db'
import type { Product, Category, Order } from '../../types/pos'

export interface SyncTransport {
  pushChanges(changes: OutboxChange[]): Promise<void>
  pullUpdates(params: {
    since?: number
    limit?: number
    entities?: Array<'product' | 'category' | 'order'>
  }): Promise<{
    products?: Product[]
    categories?: Category[]
    orders?: Order[]
    lastModifiedAt?: number
  }>
}

export class SyncEngine {
  private transport: SyncTransport

  constructor(transport: SyncTransport) {
    this.transport = transport
  }

  async getStatus(entity: SyncEntity): Promise<SyncStatusRecord> {
    const status = await db.syncStatus.get(entity)
    return (
      status || {
        id: entity,
        lastSyncAt: undefined,
        inProgress: false,
        error: null,
      }
    )
  }

  async setStatus(
    entity: SyncEntity,
    partial: Partial<SyncStatusRecord>,
  ): Promise<void> {
    const current = await this.getStatus(entity)
    await db.syncStatus.put({ ...current, ...partial, id: entity })
  }

  async sync(options?: {
    limit?: number
    entities?: SyncEntity[]
  }): Promise<void> {
    const entities: SyncEntity[] = options?.entities || [
      'product',
      'category',
      'order',
    ]

    // Push phase per entity: group changes by entity to allow partial success
    const changes = await db.outbox.orderBy('ts').toArray()
    const byEntity = new Map<SyncEntity, OutboxChange[]>()
    for (const ch of changes) {
      const arr = byEntity.get(ch.entity as SyncEntity) || []
      arr.push(ch)
      byEntity.set(ch.entity as SyncEntity, arr)
    }

    for (const entity of entities) {
      await this.setStatus(entity, { inProgress: true, error: null })
      try {
        const toPush = byEntity.get(entity) || []
        if (toPush.length) {
          await this.transport.pushChanges(toPush)
          // Remove pushed entries only for this entity
          await db.transaction('rw', db.outbox, async () => {
            for (const ch of toPush) await db.outbox.delete(ch.id)
          })
        }

        const status = await this.getStatus(entity)
        const { products, categories, orders, lastModifiedAt } =
          await this.transport.pullUpdates({
            since: status.lastSyncAt,
            limit: options?.limit,
            entities: [entity],
          })

        await db.transaction(
          'rw',
          db.products,
          db.categories,
          db.orders,
          async () => {
            if (entity === 'product' && products) {
              for (const p of products) {
                const existing = await db.products.get(p.id)
                // Conflict resolution: pick the record with newer updatedAt when available
                const incomingUpdatedAt = (p as any).updatedAt || 0
                const existingUpdatedAt = (existing as any)?.updatedAt || 0
                if (!existing || incomingUpdatedAt >= existingUpdatedAt) {
                  await db.products.put(p)
                }
              }
            }
            if (entity === 'category' && categories) {
              for (const c of categories) {
                const existing = await db.categories.get(c.id)
                const incomingUpdatedAt = (c as any).updatedAt || 0
                const existingUpdatedAt = (existing as any)?.updatedAt || 0
                if (!existing || incomingUpdatedAt >= existingUpdatedAt) {
                  await db.categories.put(c)
                }
              }
            }
            if (entity === 'order' && orders) {
              for (const o of orders) await db.orders.put(o)
            }
          },
        )

        await this.setStatus(entity, {
          inProgress: false,
          lastSyncAt: lastModifiedAt ?? Date.now(),
        })
      } catch (e) {
        await this.setStatus(entity, {
          inProgress: false,
          error: (e as Error).message,
        })
        // continue with other entities
      }
    }
  }
}

export class StubRestTransport implements SyncTransport {
  async pushChanges(_changes: OutboxChange[]): Promise<void> {
    // Stub: connect to your REST API here
  }

  async pullUpdates(_params: {
    since?: number
    limit?: number
    entities?: Array<'product' | 'category' | 'order'>
  }): Promise<{
    products?: Product[]
    categories?: Category[]
    orders?: Order[]
    lastModifiedAt?: number
  }> {
    // Stub: call REST API and return deltas
    return {
      products: [],
      categories: [],
      orders: [],
      lastModifiedAt: Date.now(),
    }
  }
}
