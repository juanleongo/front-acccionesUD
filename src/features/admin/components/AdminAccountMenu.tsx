'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  useCallback,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import styles from './admin-account-menu.module.css';

export function AdminAccountMenu({
  onOpenProfile,
  onLogout,
  loggingOut = false,
}: {
  onOpenProfile?: (() => void) | undefined;
  onLogout: () => void;
  loggingOut?: boolean;
}) {
  const { tx } = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusFirst = useRef(false);
  const id = useId();
  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  function show(keyboard = false) {
    cancelClose();
    if (loggingOut) return;
    focusFirst.current = keyboard;
    setOpen(true);
  }
  function close(restoreFocus = false) {
    cancelClose();
    setOpen(false);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }
  function scheduleClose() {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      if (!panel.current?.contains(document.activeElement)) setOpen(false);
    }, 140);
  }
  function keys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(true);
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const items = Array.from(
        panel.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]:not(:disabled)',
        ) ?? [],
      );
      const index = items.findIndex((item) => item === document.activeElement);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) %
              items.length;
      items[next]?.focus();
    }
  }
  useLayoutEffect(() => {
    if (!open) return;
    function position() {
      const button = trigger.current;
      const menu = panel.current;
      if (!button || !menu) return;
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft ?? 0) + 8;
      const top = (viewport?.offsetTop ?? 0) + 8;
      const width = viewport?.width ?? innerWidth;
      const height = viewport?.height ?? innerHeight;
      const rect = button.getBoundingClientRect();
      menu.style.width = `${Math.min(240, width - 16)}px`;
      menu.style.left = `${Math.max(left, Math.min(rect.right - menu.offsetWidth, left + width - 16 - menu.offsetWidth))}px`;
      menu.style.maxHeight = `${height - 16}px`;
      const below = rect.bottom + 8;
      menu.style.top = `${Math.max(top, Math.min(below, top + height - 16 - menu.offsetHeight))}px`;
    }
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    window.visualViewport?.addEventListener('resize', position);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      window.visualViewport?.removeEventListener('resize', position);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    if (focusFirst.current)
      panel.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
        ?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !trigger.current?.contains(target) &&
        !panel.current?.contains(target)
      ) {
        cancelClose();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, cancelClose]);
  useEffect(() => () => cancelClose(), [cancelClose]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        disabled={loggingOut}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') show();
        }}
        onPointerLeave={scheduleClose}
        onClick={() => show(true)}
        onKeyDown={(event) => {
          if (['ArrowDown', 'Enter', ' '].includes(event.key)) {
            event.preventDefault();
            show(true);
            if (open)
              panel.current
                ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
                ?.focus();
          } else if (event.key === 'Escape') close(true);
        }}
        onBlur={(event) => {
          if (!panel.current?.contains(event.relatedTarget)) scheduleClose();
        }}
      >
        <Icon name="user" size={16} />
        {onOpenProfile
          ? tx('Mi perfil', 'My profile')
          : tx('Mi cuenta', 'My account')}
        <span aria-hidden="true">⌄</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="menu"
            aria-label={tx('Opciones de mi cuenta', 'My account options')}
            className={styles.menu}
            onPointerEnter={cancelClose}
            onPointerLeave={scheduleClose}
            onKeyDown={keys}
            onBlur={(event) => {
              if (
                !panel.current?.contains(event.relatedTarget) &&
                event.relatedTarget !== trigger.current
              )
                close();
            }}
          >
            {onOpenProfile && (
              <button
                role="menuitem"
                tabIndex={-1}
                type="button"
                onClick={() => {
                  close(true);
                  onOpenProfile();
                }}
              >
                <Icon name="user" size={18} />
                {tx('Ver perfil', 'View profile')}
              </button>
            )}
            <button
              role="menuitem"
              tabIndex={-1}
              type="button"
              className={styles.signOut}
              disabled={loggingOut}
              onClick={() => {
                close(true);
                onLogout();
              }}
            >
              <Icon name="arrow" size={18} />
              {tx('Cerrar sesión', 'Sign out')}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
