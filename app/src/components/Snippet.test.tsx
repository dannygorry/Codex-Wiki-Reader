import { render, screen } from '@testing-library/react-native';
import { HIGHLIGHT_END, HIGHLIGHT_START } from '../data/repo';
import { Snippet } from './Snippet';

describe('Snippet', () => {
  it('highlights matched words', async () => {
    await render(
      <Snippet text={`Slash and ${HIGHLIGHT_START}dash${HIGHLIGHT_END} through enemies`} />,
    );
    const match = screen.getByText('dash');
    expect(match).toBeTruthy();
    expect(screen.getByText(/Slash and/)).toBeTruthy();
  });
});
