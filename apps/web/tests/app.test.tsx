import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('renders Venue branding and tagline', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Venue' })).toBeInTheDocument();
    expect(screen.getByText('Find your next experience.')).toBeInTheDocument();
  });
});
