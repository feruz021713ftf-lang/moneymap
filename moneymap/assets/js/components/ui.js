/** UI Components — Modal, Toast, Confirm */

import { t } from '../translations.js';

export function showToast(message, type = 'success', duration = 3000) {
  const root = document.getElementById('toast-root');
  const icons = { success: 'check-circle', error: 'x-circle', info: 'info' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon = document.createElement('i');
  icon.dataset.lucide = icons[type] || 'info';
  const text = document.createElement('span');
  text.textContent = message;
  el.append(icon, text);
  root.appendChild(el);
  if (window.lucide) lucide.createIcons({ nodes: [el] });
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(40px)';
    el.style.transition = '0.3s';
    setTimeout(() => el.remove(), 300);
  }, duration);
}

export function showModal({ title, body, footer, onClose }) {
  const root = document.getElementById('modal-root');
  root.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="modal-close" data-action="close"><i data-lucide="x"></i></button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>
  `;
  root.appendChild(backdrop);
  if (window.lucide) lucide.createIcons({ nodes: [backdrop] });

  let closed = false;
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', esc);
    backdrop.remove();
    if (onClose) onClose();
  };

  backdrop.querySelector('[data-action="close"]')?.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  document.addEventListener('keydown', esc);

  return { close, el: backdrop };
}

export function showConfirm({ title, text, onConfirm, danger = true }) {
  const footer = `
    <button class="btn btn-secondary" data-action="cancel">${t('cancel')}</button>
    <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${t('confirm')}</button>
  `;
  const body = `
    <div class="confirm-text">
      <div class="confirm-icon"><i data-lucide="alert-triangle"></i></div>
      <h4>${title || t('confirm_delete')}</h4>
      <p>${text || t('confirm_delete_text')}</p>
    </div>
  `;
  const modal = showModal({ title: title || t('confirm'), body, footer });
  modal.el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => modal.close());
  modal.el.querySelector('[data-action="confirm"]')?.addEventListener('click', () => {
    modal.close();
    if (onConfirm) onConfirm();
  });
  return modal;
}

export function emptyState(icon, title, desc, btnHtml = '') {
  return `
    <div class="empty-state">
      <i data-lucide="${icon}"></i>
      <h3>${title}</h3>
      <p>${desc}</p>
      ${btnHtml}
    </div>
  `;
}
