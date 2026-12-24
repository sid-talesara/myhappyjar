import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PromptChip } from './PromptChip';

function setup(props: Partial<React.ComponentProps<typeof PromptChip>> = {}) {
  const handlers = { onUse: jest.fn(), onSwap: jest.fn(), onRoughDay: jest.fn(), onDismiss: jest.fn() };
  const view = render(<PromptChip prompt="What did the sky do today?" active={false} gentle={false} {...handlers} {...props} />);
  return { ...handlers, ...view };
}

describe('PromptChip', () => {
  it('offers another prompt or a gentler one without answering it', () => {
    const chip = setup();
    fireEvent.press(chip.getByText('Another one'));
    fireEvent.press(chip.getByText('Rough day?'));
    expect(chip.onSwap).toHaveBeenCalledTimes(1);
    expect(chip.onRoughDay).toHaveBeenCalledTimes(1);
    expect(chip.onUse).not.toHaveBeenCalled();
  });

  it('can still be swapped once it is gentle', () => {
    const chip = setup({ gentle: true });
    expect(chip.getByText('Another one')).toBeTruthy();
    expect(chip.queryByText('Rough day?')).toBeNull();
  });

  it('puts the choices away once the prompt is being answered', () => {
    const chip = setup({ active: true });
    expect(chip.queryByText('Another one')).toBeNull();
    expect(chip.queryByText('Rough day?')).toBeNull();
  });
});
