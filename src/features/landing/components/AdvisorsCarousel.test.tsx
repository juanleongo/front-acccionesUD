// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { advisorsPreview } from '../data/advisors-preview';
import { AdvisorsCarousel } from './AdvisorsCarousel';

afterEach(() => {
  vi.unstubAllGlobals();
  setAppLocale('es');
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

it('permite navegar con los indicadores, el teclado y el desplazamiento manual', () => {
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
