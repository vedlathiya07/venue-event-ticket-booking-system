import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Dialog } from '../src/components/ui/Dialog';
import { CustomSelect } from '../src/components/ui/Select';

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

function SelectHarness() {
  const [value, setValue] = useState('');
  return (
    <CustomSelect
      label="Category"
      value={value}
      onChange={setValue}
      options={[
        { value: '', label: 'All categories' },
        { value: 'CONCERT', label: 'Concert' },
        { value: 'THEATRE', label: 'Theatre' },
      ]}
    />
  );
}

describe('Accessible CustomSelect primitive', () => {
  it('opens listbox on click, supports keyboard ArrowDown + Enter selection, and closes on Escape', async () => {
    const user = userEvent.setup();
    render(<SelectHarness />);

    const trigger = screen.getByRole('combobox', { name: 'Category' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('All categories');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}{Enter}');
    expect(trigger).toHaveTextContent('Concert');
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    await user.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
    expect(trigger).toHaveFocus();
  });
});
