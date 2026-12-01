// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { advisorsPreview } from '../data/advisors-preview';
import { AdvisorsCarousel } from './AdvisorsCarousel';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setAppLocale('es');
});

it('reanuda con el control enfocado y avanza desde la posición visible sin reiniciar el temporizador al desplazar', () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  render(<AdvisorsCarousel />);
  const viewport = screen.getByRole('group', {
    name: 'Perfiles de comisionistas',
  });
  Object.defineProperties(viewport, {
    scrollWidth: { value: 2000 },
    clientWidth: { value: 500 },
  });
  vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    bottom: 500,
  } as DOMRect);
  const scrollTo = vi.fn();
  Object.defineProperty(viewport, 'scrollTo', { value: scrollTo });
  const motion = screen.getByRole('button', { name: 'Pausar carrusel' });
  motion.focus();
  fireEvent.click(motion);
  act(() => vi.advanceTimersByTime(8400));
  expect(scrollTo).not.toHaveBeenCalled();

  fireEvent.click(motion);
  expect(motion).toHaveFocus();
  act(() => vi.advanceTimersByTime(4000));
  viewport.scrollLeft = 750;
  fireEvent.scroll(viewport);
  act(() => vi.advanceTimersByTime(200));
  expect(scrollTo).toHaveBeenLastCalledWith({
    left: 1125,
    behavior: 'smooth',
  });

  viewport.focus();
  scrollTo.mockClear();
  act(() => vi.advanceTimersByTime(4200));
  expect(scrollTo).not.toHaveBeenCalled();
});

it('mantiene perfiles únicos y permite pausar la rotación sin flechas adicionales', () => {
  setAppLocale('es');
  const frame = vi.fn(() => 1);
  vi.stubGlobal('requestAnimationFrame', frame);
  const { container } = render(<AdvisorsCarousel />);
  expect(frame).not.toHaveBeenCalled();
  expect(container.querySelectorAll('article')).toHaveLength(
    advisorsPreview.length,
  );
  expect(
    screen.queryByRole('button', {
      name: /Comisionista anterior|Comisionista siguiente/,
    }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Pausar carrusel' }));
  expect(
    screen.getByRole('button', { name: 'Reanudar carrusel' }),
  ).toBeVisible();
  expect(
    screen.queryByText(/Perfiles, licencias y resultados de demostración/),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Ver Directorio Completo →' }),
  ).toBeVisible();
});

it('permite navegar sin animación con movimiento reducido, teclado y desplazamiento manual', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  setAppLocale('es');
  render(<AdvisorsCarousel />);
  const viewport = screen.getByRole('group', {
    name: 'Perfiles de comisionistas',
  });
  Object.defineProperties(viewport, {
    scrollWidth: { value: 2000 },
    clientWidth: { value: 500 },
  });
  const last = advisorsPreview.length;
  fireEvent.click(
    screen.getByRole('button', { name: `Ver comisionista ${last}` }),
  );
  expect(viewport.scrollLeft).toBe(1500);
  expect(
    screen.getByRole('button', { name: `Ver comisionista ${last}` }),
  ).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(viewport, { key: 'Home' });
  expect(viewport.scrollLeft).toBe(0);
  expect(
    screen.getByRole('button', { name: 'Ver comisionista 1' }),
  ).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(viewport, { key: 'ArrowRight' });
  expect(viewport.scrollLeft).toBe(1500 / (last - 1));
  expect(
    screen.getByRole('button', { name: 'Ver comisionista 2' }),
  ).toHaveAttribute('aria-pressed', 'true');
  viewport.scrollLeft = 1500;
  fireEvent.scroll(viewport);
  expect(
    screen.getByRole('button', { name: `Ver comisionista ${last}` }),
  ).toHaveAttribute('aria-pressed', 'true');
});
