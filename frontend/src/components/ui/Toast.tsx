import { useState, useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  description?: string;
  action?: ToastAction;
  duration?: number;
}

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastOptions {
  type?: ToastType;
  description?: string;
  action?: { label: string; onClick: () => void };
  duration?: number;
}

const DEFAULT_DURATION = 5000;
const MAX_TOASTS = 5;

// Simple toast state
let toastListeners: Array<(toasts: Toast[]) => void> = [];
let toasts: Toast[] = [];

function notifyListeners() {
  toastListeners.forEach(listener => listener([...toasts]));
}

export const toast = {
  success: (message: string, options?: ToastOptions) => addToast('success', message, options),
  error: (message: string, options?: ToastOptions) => addToast('error', message, options),
  warning: (message: string, options?: ToastOptions) => addToast('warning', message, options),
  info: (message: string, options?: ToastOptions) => addToast('info', message, options),

  dismiss: (id: string) => {
    toasts = toasts.filter(t => t.id !== id);
    notifyListeners();
  },

  clear: () => {
    toasts = [];
    notifyListeners();
  },
};

function addToast(type: ToastType, message: string, options?: ToastOptions): string {
  const id = crypto.randomUUID();
  const duration = options?.duration ?? DEFAULT_DURATION;

  const newToast: Toast = {
    id,
    type,
    message,
    description: options?.description,
    action: options?.action,
    duration,
  };

  // Limit toast count
  if (toasts.length >= MAX_TOASTS) {
    toasts.shift();
  }

  toasts.push(newToast);
  notifyListeners();

  // Auto dismiss
  if (duration > 0) {
    setTimeout(() => {
      toast.dismiss(id);
    }, duration);
  }

  return id;
}

// Hook for consuming toast state
export function useToasts() {
  const [state, setState] = useState<Toast[]>([]);

  useEffect(() => {
    const listener = (newToasts: Toast[]) => setState(newToasts);
    toastListeners.push(listener);
    setState([...toasts]); // Initial state

    return () => {
      toastListeners = toastListeners.filter(l => l !== listener);
    };
  }, []);

  return state;
}

// Toast container component
export function ToastContainer() {
  const toasts = useToasts();

  const getIcon = (type: ToastType) => {
    switch (type) {
      case 'success': return '✓';
      case 'error': return '✕';
      case 'warning': return '⚠';
      case 'info': return 'ℹ';
    }
  };

  const getStyles = (type: ToastType) => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800';
      case 'error':
        return 'bg-red-50 border-red-200 text-red-800';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'info':
        return 'bg-blue-50 border-blue-200 text-blue-800';
    }
  };

  const getIconStyles = (type: ToastType) => {
    switch (type) {
      case 'success':
        return 'bg-green-500 text-white';
      case 'error':
        return 'bg-red-500 text-white';
      case 'warning':
        return 'bg-yellow-500 text-white';
      case 'info':
        return 'bg-blue-500 text-white';
    }
  };

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-3 p-4 rounded-xl border shadow-lg ${getStyles(t.type)}`}
        >
          <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${getIconStyles(t.type)}`}>
            {getIcon(t.type)}
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm">{t.message}</p>
            {t.description && (
              <p className="text-xs opacity-80 mt-0.5">{t.description}</p>
            )}
            {t.action && (
              <button
                onClick={t.action.onClick}
                className="mt-2 text-xs font-medium underline hover:no-underline"
              >
                {t.action.label}
              </button>
            )}
          </div>
          <button
            onClick={() => toast.dismiss(t.id)}
            className="flex-shrink-0 text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}