import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { AppBootstrap } from '../AppBootstrap';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('AppBootstrap', () => {
  it('shows the app after database initialization succeeds', async () => {
    const initialization = deferred();
    const initialize = jest.fn(() => initialization.promise);
    const view = await render(
      <AppBootstrap initialize={initialize}>
        <Text>应用内容</Text>
      </AppBootstrap>,
    );

    initialization.resolve();
    await waitFor(() => expect(view.getByText('应用内容')).toBeTruthy());
    expect(initialize).toHaveBeenCalledTimes(1);
  });

  it('offers retry when database initialization fails', async () => {
    const firstInitialization = deferred();
    const retryInitialization = deferred();
    const initialize = jest
      .fn()
      .mockReturnValueOnce(firstInitialization.promise)
      .mockReturnValueOnce(retryInitialization.promise);
    const view = await render(
      <AppBootstrap initialize={initialize}>
        <Text>应用内容</Text>
      </AppBootstrap>,
    );

    firstInitialization.reject(new Error('open failed'));
    await waitFor(() => expect(view.getByText('本地数据加载失败')).toBeTruthy());
    fireEvent.press(view.getByText('重试'));
    await waitFor(() => expect(view.getByText('正在加载本地数据...')).toBeTruthy());
    retryInitialization.resolve();
    await waitFor(() => expect(view.getByText('应用内容')).toBeTruthy());
    expect(initialize).toHaveBeenCalledTimes(2);
  });
});
