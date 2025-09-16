import {
  db,
  type PrintJob,
  type PrintDestination,
  type PrintPriority,
  type PrintFormat,
} from './db'
import type { Order } from '../../types/pos'

type TemplateRenderer = (payload: unknown) => string
type EscPosRenderer = (payload: unknown) => Uint8Array

const defaultTemplates: Record<PrintDestination, TemplateRenderer> = {
  receipt: (payload: unknown) => formatReceipt(payload as Order),
  kitchen: (payload: unknown) => formatKitchen(payload as Order),
  bar: (payload: unknown) => formatBar(payload as Order),
}

const defaultEscPos: Record<PrintDestination, EscPosRenderer> = {
  receipt: (payload: unknown) => escposReceipt(payload as Order),
  kitchen: (payload: unknown) => escposKitchen(payload as Order),
  bar: (payload: unknown) => escposKitchen(payload as Order),
}

function formatReceipt(order: Order): string {
  const lines: string[] = []
  lines.push('=== RECEIPT ===')
  lines.push(`Order #${order.id}`)
  for (const item of order.items) {
    lines.push(
      `- ${item.productId} x${item.quantity}  $${item.totalPrice.toFixed(2)}`,
    )
  }
  lines.push(`Total: $${order.total.toFixed(2)}`)
  lines.push(new Date(order.createdAt).toLocaleString())
  return lines.join('\n')
}

function formatKitchen(order: Order): string {
  const lines: string[] = []
  lines.push('=== KITCHEN TICKET ===')
  lines.push(`Order #${order.id}`)
  for (const item of order.items) {
    lines.push(`- ${item.productId} x${item.quantity}`)
  }
  return lines.join('\n')
}

function formatBar(order: Order): string {
  const lines: string[] = []
  lines.push('=== BAR TICKET ===')
  lines.push(`Order #${order.id}`)
  for (const item of order.items) {
    lines.push(`- ${item.productId} x${item.quantity}`)
  }
  return lines.join('\n')
}

// Minimal ESC/POS helpers
function writeText(text: string): Uint8Array {
  const encoder = new TextEncoder()
  return encoder.encode(text)
}

// NOTE: I have used AI to generate this function.
// I need to understand how this function works.
function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}
const ESC = 0x1b
const GS = 0x1d
const CMD_INIT = new Uint8Array([ESC, 0x40]) // Initialize printer
const CMD_CUT = new Uint8Array([GS, 0x56, 0x00]) // Full cut
const CMD_NEWLINE = new Uint8Array([0x0a])

function escposReceipt(order: Order): Uint8Array {
  const parts: Uint8Array[] = [CMD_INIT]
  parts.push(writeText('RECEIPT\n'))
  parts.push(writeText(`Order #${order.id}\n`))
  for (const item of order.items) {
    parts.push(
      writeText(
        `- ${item.productId} x${item.quantity}  $${item.totalPrice.toFixed(
          2,
        )}\n`,
      ),
    )
  }
  parts.push(writeText(`Total: $${order.total.toFixed(2)}\n`))
  parts.push(CMD_NEWLINE)
  parts.push(CMD_CUT)
  return concatBytes(parts)
}

function escposKitchen(order: Order): Uint8Array {
  const parts: Uint8Array[] = [CMD_INIT]
  parts.push(writeText('KITCHEN\n'))
  parts.push(writeText(`Order #${order.id}\n`))
  for (const item of order.items) {
    parts.push(writeText(`- ${item.productId} x${item.quantity}\n`))
  }
  parts.push(CMD_NEWLINE)
  parts.push(CMD_CUT)
  return concatBytes(parts)
}

export interface PrintAdapter {
  print(job: PrintJob): Promise<void>
}

class ConsolePrintAdapter implements PrintAdapter {
  async print(job: PrintJob): Promise<void> {
    // Simulate printing: in real app, talk to printer service/API

    console.log(`[PRINT:${job.destination}:${job.priority}]`)

    console.log(job.content || job.payload)
  }
}

export class PrintJobManager {
  private adapter: PrintAdapter
  private templates: Record<PrintDestination, TemplateRenderer>
  private escpos: Record<PrintDestination, EscPosRenderer>
  private processing = false
  private listeners: Array<
    (event: {
      type: 'queued' | 'printing' | 'completed' | 'failed'
      job: PrintJob
    }) => void
  > = []

  constructor(
    adapter?: PrintAdapter,
    templates?: Partial<Record<PrintDestination, TemplateRenderer>>,
    escpos?: Partial<Record<PrintDestination, EscPosRenderer>>,
  ) {
    this.adapter = adapter || new ConsolePrintAdapter()
    this.templates = { ...defaultTemplates, ...(templates || {}) }
    this.escpos = { ...defaultEscPos, ...(escpos || {}) }
  }

  async enqueue(
    payload: unknown,
    destination: PrintDestination,
    priority: PrintPriority = 'normal',
    format: PrintFormat = 'text',
  ): Promise<string> {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const content =
      format === 'text'
        ? this.templates[destination]?.(payload) || ''
        : undefined
    const binary =
      format === 'escpos' ? this.escpos[destination]?.(payload) : undefined
    const job: PrintJob = {
      id,
      destination,
      priority,
      status: 'pending',
      attempts: 0,
      maxAttempts: 3,
      scheduledAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      payload,
      content,
      format,
      binary,
      lastError: null,
    }
    await db.printJobs.put(job)
    this.emit({ type: 'queued', job })
    // fire-and-forget process
    this.process().catch(() => {})
    return id
  }

  async process(): Promise<void> {
    if (this.processing) return
    this.processing = true
    try {
      // pick next job by priority then scheduled time
      const jobs = await db.printJobs
        .where('status')
        .equals('pending')
        .toArray()
      const priorityOrder: PrintPriority[] = ['high', 'normal', 'low']
      jobs.sort((a, b) => {
        const pa = priorityOrder.indexOf(a.priority)
        const pb = priorityOrder.indexOf(b.priority)
        if (pa !== pb) return pa - pb
        return a.scheduledAt - b.scheduledAt
      })

      for (const job of jobs) {
        await db.printJobs.update(job.id, {
          status: 'printing',
          updatedAt: Date.now(),
        })
        this.emit({ type: 'printing', job })
        try {
          await this.adapter.print(job)
          await db.printJobs.update(job.id, {
            status: 'completed',
            updatedAt: Date.now(),
            lastError: null,
          })
          this.emit({ type: 'completed', job })
        } catch (e) {
          const attempts = job.attempts + 1
          const failed = attempts >= job.maxAttempts
          await db.printJobs.update(job.id, {
            status: failed ? 'failed' : 'pending',
            attempts,
            updatedAt: Date.now(),
            lastError: (e as Error).message,
            // backoff retry: schedule 2^attempts * 1000 ms later
            scheduledAt: failed
              ? job.scheduledAt
              : Date.now() + Math.pow(2, attempts) * 1000,
          })
          if (failed) this.emit({ type: 'failed', job })
        }
      }
    } finally {
      this.processing = false
    }
  }

  async getQueue(): Promise<PrintJob[]> {
    return db.printJobs.orderBy('scheduledAt').toArray()
  }

  on(
    listener: (event: {
      type: 'queued' | 'printing' | 'completed' | 'failed'
      job: PrintJob
    }) => void,
  ): () => void {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener)
    }
  }

  private emit(event: {
    type: 'queued' | 'printing' | 'completed' | 'failed'
    job: PrintJob
  }) {
    for (const l of this.listeners) l(event)
  }
}

export const printJobManager = new PrintJobManager()
