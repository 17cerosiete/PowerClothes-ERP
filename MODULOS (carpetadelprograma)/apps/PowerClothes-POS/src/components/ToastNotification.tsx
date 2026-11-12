import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './ToastNotification.css';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastOptions {
  message: string;
  type: ToastType;
  duration?: number;
}

// Simple imperative toast manager
class ToastManager {
  private container: HTMLDivElement | null = null;
  private root: any = null;
  private toasts: Array<{ id: number; message: string; type: ToastType }> = [];
  private nextId = 0;

  private init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
      this.root = createRoot(this.container);
    }
  }

  private render() {
    this.root.render(
      <>
        {this.toasts.map(t => (
          <div key={t.id} className={`toast-notification toast-${t.type}`}>
            {this.getIcon(t.type)} {t.message}
          </div>
        ))}
      </>
    );
  }

  private getIcon(type: ToastType) {
    switch (type) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'warning': return '⚠️';
      case 'info': return 'ℹ️';
      default: return '';
    }
  }

  show(options: ToastOptions) {
    this.init();
    const id = this.nextId++;
    this.toasts.push({ id, message: options.message, type: options.type });
    this.render();

    setTimeout(() => {
      this.toasts = this.toasts.filter(t => t.id !== id);
      this.render();
    }, options.duration || 4000);
  }
}

const toastManager = new ToastManager();

export const toast = {
  success: (message: string, duration?: number) => toastManager.show({ message, type: 'success', duration }),
  error: (message: string, duration?: number) => toastManager.show({ message, type: 'error', duration }),
  info: (message: string, duration?: number) => toastManager.show({ message, type: 'info', duration }),
  warning: (message: string, duration?: number) => toastManager.show({ message, type: 'warning', duration }),
};
