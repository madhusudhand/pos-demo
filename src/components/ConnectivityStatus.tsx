import React, { useState, useEffect } from 'react'

interface ConnectivityStatusProps {
  className?: string
}

export const ConnectivityStatus: React.FC<ConnectivityStatusProps> = ({
  className = '',
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [syncStatus, setSyncStatus] = useState<'synced' | 'pending' | 'error'>(
    'synced',
  )
  const [lastSync, setLastSync] = useState<Date>(new Date())

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      // Simulate sync attempt when coming back online
      setSyncStatus('pending')
      setTimeout(() => {
        setSyncStatus('synced')
        setLastSync(new Date())
      }, 2000)
    }

    const handleOffline = () => {
      setIsOnline(false)
      setSyncStatus('pending')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Simulate periodic sync checks
    const syncInterval = setInterval(() => {
      if (isOnline) {
        setSyncStatus('pending')
        setTimeout(() => {
          setSyncStatus(Math.random() > 0.1 ? 'synced' : 'error')
          setLastSync(new Date())
        }, 1000)
      }
    }, 30000) // Check every 30 seconds

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearInterval(syncInterval)
    }
  }, [isOnline])

  const getStatusColor = () => {
    if (!isOnline) return 'bg-red-500'
    if (syncStatus === 'error') return 'bg-yellow-500'
    if (syncStatus === 'pending') return 'bg-blue-500'
    return 'bg-green-500'
  }

  const getStatusText = () => {
    if (!isOnline) return 'OFFLINE'
    if (syncStatus === 'error') return 'SYNC ERROR'
    if (syncStatus === 'pending') return 'SYNCING...'
    return 'ONLINE'
  }

  const formatLastSync = () => {
    const now = new Date()
    const diffMinutes = Math.floor((now.getTime() - lastSync.getTime()) / 60000)
    if (diffMinutes < 1) return 'Just now'
    if (diffMinutes < 60) return `${diffMinutes}m ago`
    const diffHours = Math.floor(diffMinutes / 60)
    return `${diffHours}h ago`
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className='flex items-center gap-2'>
        <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
        <span className='text-sm font-medium text-slate-700'>
          {getStatusText()}
        </span>
      </div>
      {isOnline && syncStatus === 'synced' && (
        <span className='text-xs text-slate-500'>
          Last sync: {formatLastSync()}
        </span>
      )}
    </div>
  )
}
