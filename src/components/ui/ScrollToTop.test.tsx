// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ScrollToTop } from './ScrollToTop';

beforeEach(() => {
  Object.defineProperty(window, 'scrollY', {
    value: 0,
    configurable: true,
    writable: true,
  });
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
});

it('appears after one pixel, scrolls to the top and disappears at the top', () => {
  render(<ScrollToTop />);
  expect(
    screen.queryByRole('button', { name: 'Volver arriba' }),
  ).not.toBeInTheDocument();
  Object.defineProperty(window, 'scrollY', { value: 1, configurable: true });
  fireEvent.scroll(window);
  fireEvent.click(screen.getByRole('button', { name: 'Volver arriba' }));
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  fireEvent.scroll(window);
  expect(
    screen.queryByRole('button', { name: 'Volver arriba' }),
  ).not.toBeInTheDocument();
});

it('respects reduced motion', () => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  Object.defineProperty(window, 'scrollY', { value: 10, configurable: true });
  render(<ScrollToTop />);
  fireEvent.click(screen.getByRole('button', { name: 'Volver arriba' }));
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
});
