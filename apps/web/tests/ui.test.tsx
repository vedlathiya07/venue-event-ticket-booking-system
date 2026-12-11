import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Dialog } from '../src/components/ui/Dialog';

function DialogHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open modal
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Confirm action">
        <p>Dialog body content</p>
        <button type="button" onClick={() => setOpen(false)}>
          Done
        </button>
      </Dialog>
    </div>
  );
}

describe('Accessible Dialog primitive', () => {
  it('opens with role=dialog, closes on Escape, and restores focus to trigger', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    await user.click(trigger);

    expect(screen.getByRole('dialog', { name: 'Confirm action' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });
});
