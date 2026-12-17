import { fireEvent, render, screen } from '@testing-library/react-native';
import { HtmlView } from './HtmlView';

describe('HtmlView', () => {
  it('renders paragraphs, lists and tables as text', async () => {
    await render(
      <HtmlView
        html={
          '<p>Excalibur is a <b>Warframe</b>.</p><ul><li>Starter</li></ul><table><tr><th>Health</th></tr><tr><td>270</td></tr></table>'
        }
      />,
    );
    expect(screen.getByText('Warframe')).toBeTruthy();
    expect(screen.getByText('Starter')).toBeTruthy();
    expect(screen.getByText('Health')).toBeTruthy();
    expect(screen.getByText('270')).toBeTruthy();
  });

  it('reports link presses with the href', async () => {
    const onLinkPress = jest.fn();
    await render(
      <HtmlView
        html={'<p>See <a href="https://wiki.warframe.com/w/Mag">Mag</a></p>'}
        onLinkPress={onLinkPress}
      />,
    );
    await fireEvent.press(screen.getByText('Mag'));
    expect(onLinkPress).toHaveBeenCalledWith('https://wiki.warframe.com/w/Mag');
  });
});
