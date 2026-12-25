import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PLAIN_QUESTION, TodaysQuestion } from './TodaysQuestion';

function setup(props: Partial<React.ComponentProps<typeof TodaysQuestion>> = {}) {
  const handlers = { onSwap: jest.fn(), onRoughDay: jest.fn(), onOwn: jest.fn() };
  const view = render(
    <TodaysQuestion prompt="What did the sky do today?" canSwap gentle={false} {...handlers} {...props} />,
  );
  return { ...handlers, ...view };
}

describe('TodaysQuestion', () => {
  it('offers another question, a gentler one, or none', () => {
    const question = setup();
    fireEvent.press(question.getByText('Another one'));
    fireEvent.press(question.getByText('Rough day?'));
    fireEvent.press(question.getByText('My own'));
    expect(question.onSwap).toHaveBeenCalledTimes(1);
    expect(question.onRoughDay).toHaveBeenCalledTimes(1);
    expect(question.onOwn).toHaveBeenCalledTimes(1);
  });

  it('can still be swapped once it is gentle', () => {
    const question = setup({ gentle: true });
    expect(question.getByText('Another one')).toBeTruthy();
    expect(question.queryByText('Rough day?')).toBeNull();
  });

  it('asks its plain question, with nothing to choose, when there is no prompt', () => {
    const question = setup({ prompt: null });
    expect(question.getByText(PLAIN_QUESTION)).toBeTruthy();
    expect(question.queryByText('Another one')).toBeNull();
  });
});
