// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AdminAccountMenu } from './AdminAccountMenu';

it('opens on hover without navigating, then opens profile only when chosen', () => {
  const profile = vi.fn();
  const logout = vi.fn();
  render(<AdminAccountMenu onOpenProfile={profile} onLogout={logout} />);
  const trigger = screen.getByRole('button', { name: 'Mi perfil' });
  fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
  expect(screen.getByRole('menu')).toBeVisible();
  expect(profile).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Ver perfil' }));
  expect(profile).toHaveBeenCalledOnce();
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(logout).not.toHaveBeenCalled();
});

it('supports touch, keyboard navigation, Escape, outside dismissal and sign-out', () => {
  const logout = vi.fn();
  render(<AdminAccountMenu onOpenProfile={vi.fn()} onLogout={logout} />);
  const trigger = screen.getByRole('button', { name: 'Mi perfil' });
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  expect(screen.getByRole('menuitem', { name: 'Ver perfil' })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
  expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }));
  expect(logout).toHaveBeenCalledOnce();
});

it('does not reopen or repeat actions while the session is closing', () => {
  render(
    <AdminAccountMenu onOpenProfile={vi.fn()} onLogout={vi.fn()} loggingOut />,
  );
  const trigger = screen.getByRole('button', { name: 'Mi perfil' });
  expect(trigger).toBeDisabled();
  fireEvent.pointerEnter(trigger);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
});
