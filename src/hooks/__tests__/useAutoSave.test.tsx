import { act, renderHook } from '@testing-library/react-native';

import { useAutoSave } from '../useAutoSave';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

describe('useAutoSave', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('saves the latest value after 500ms without changes', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'latest',
    });
    const hook = await renderHook(() =>
      useAutoSave<string>({
        onSave,
      }),
    );

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('latest');
      jest.advanceTimersByTime(499);
    });
    expect(onSave).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('latest');
  });

  it('restarts the delay when another value is scheduled', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'second',
    });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('first');
      jest.advanceTimersByTime(400);
      hook.result.current.schedule('second');
      jest.advanceTimersByTime(100);
    });
    expect(onSave).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(400);
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('second');
  });

  it('does not save a value that matches the saved baseline', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'initial',
    });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('initial');
      jest.advanceTimersByTime(500);
    });

    expect(onSave).not.toHaveBeenCalled();
  });

  it('uses the provided equality check for structured drafts', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: { title: 'same' },
    });
    const hook = await renderHook(() =>
      useAutoSave({
        isEqual: (
          left: { title: string },
          right: { title: string },
        ) => left.title === right.title,
        onSave,
      }),
    );

    await act(() => {
      hook.result.current.markSaved({ title: 'same' });
      hook.result.current.schedule({ title: 'same' });
      jest.advanceTimersByTime(500);
    });

    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a scheduled value immediately when flushed manually', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'draft',
    });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('draft');
    });
    await act(async () => {
      await hook.result.current.saveNow();
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('draft');

    await act(() => {
      jest.advanceTimersByTime(500);
    });

    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('does not save the same value again after a successful save', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'draft',
    });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('draft');
    });
    await act(async () => {
      await hook.result.current.saveNow();
    });
    await act(() => {
      hook.result.current.schedule('draft');
      jest.advanceTimersByTime(500);
    });

    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('serializes saves and follows a pending save with the latest value', async () => {
    const firstSave = deferred<{
      status: 'saved';
      value: string;
    }>();
    const onSave = jest
      .fn()
      .mockReturnValueOnce(firstSave.promise)
      .mockResolvedValueOnce({
        status: 'saved' as const,
        value: 'second',
      });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('first');
      jest.advanceTimersByTime(500);
    });
    await act(() => {
      hook.result.current.schedule('second');
      jest.advanceTimersByTime(500);
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenLastCalledWith('first');

    await act(async () => {
      firstSave.resolve({ status: 'saved', value: 'first' });
      await firstSave.promise;
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith('second');
  });

  it('reports whether a save is currently running', async () => {
    const request = deferred<{
      status: 'saved';
      value: string;
    }>();
    const hook = await renderHook(() =>
      useAutoSave<string>({
        onSave: () => request.promise,
      }),
    );

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('draft');
      jest.advanceTimersByTime(500);
    });

    expect(hook.result.current.isSaving).toBe(true);
    expect(hook.result.current.isSavingNow()).toBe(true);

    await act(async () => {
      request.resolve({ status: 'saved', value: 'draft' });
      await request.promise;
      await Promise.resolve();
    });

    expect(hook.result.current.isSaving).toBe(false);
    expect(hook.result.current.isSavingNow()).toBe(false);
  });

  it('keeps reporting saving while a queued latest value starts', async () => {
    const firstSave = deferred<{
      status: 'saved';
      value: string;
    }>();
    const secondSave = deferred<{
      status: 'saved';
      value: string;
    }>();
    const onSave = jest
      .fn()
      .mockReturnValueOnce(firstSave.promise)
      .mockReturnValueOnce(secondSave.promise);
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('first');
      jest.advanceTimersByTime(500);
    });
    await act(() => {
      hook.result.current.schedule('second');
      jest.advanceTimersByTime(500);
    });

    await act(async () => {
      firstSave.resolve({ status: 'saved', value: 'first' });
      await firstSave.promise;
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(2);
    expect(hook.result.current.isSaving).toBe(true);
    expect(hook.result.current.isSavingNow()).toBe(true);

    await act(async () => {
      secondSave.resolve({ status: 'saved', value: 'second' });
      await secondSave.promise;
      await Promise.resolve();
    });

    expect(hook.result.current.isSaving).toBe(false);
    expect(hook.result.current.isSavingNow()).toBe(false);
  });

  it('uses the latest onSave callback when the debounce expires', async () => {
    const firstOnSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'draft',
    });
    const latestOnSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'draft',
    });
    let onSave = firstOnSave;
    const hook = await renderHook(() =>
      useAutoSave<string>({ onSave }),
    );

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('draft');
    });
    onSave = latestOnSave;
    await hook.rerender(undefined);
    await act(async () => {
      jest.advanceTimersByTime(500);
      await Promise.resolve();
    });

    expect(firstOnSave).not.toHaveBeenCalled();
    expect(latestOnSave).toHaveBeenCalledWith('draft');
  });

  it('keeps a retry value dirty so a later edit can save it again', async () => {
    const onSave = jest
      .fn()
      .mockResolvedValueOnce({ status: 'retry' as const })
      .mockResolvedValueOnce({
        status: 'saved' as const,
        value: 'draft after failure',
      });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('draft');
      jest.advanceTimersByTime(500);
    });
    await act(async () => {
      await Promise.resolve();
    });

    await act(() => {
      hook.result.current.schedule('draft after failure');
      jest.advanceTimersByTime(500);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenNthCalledWith(1, 'draft');
    expect(onSave).toHaveBeenNthCalledWith(2, 'draft after failure');
  });

  it('cancels a pending save and discards that pending value', async () => {
    const onSave = jest.fn().mockResolvedValue({
      status: 'saved' as const,
      value: 'draft',
    });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('draft');
      hook.result.current.cancel();
      jest.advanceTimersByTime(500);
    });

    expect(onSave).not.toHaveBeenCalled();
  });

  it('cancels a queued follow-up while the current save finishes', async () => {
    const request = deferred<{
      status: 'saved';
      value: string;
    }>();
    const onSave = jest.fn(() => request.promise);
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('saving');
      jest.advanceTimersByTime(500);
      hook.result.current.schedule('discarded');
      jest.advanceTimersByTime(500);
      hook.result.current.cancel();
    });

    await act(async () => {
      request.resolve({ status: 'saved', value: 'saving' });
      await request.promise;
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('saving');
  });

  it('uses an in-flight save result as the baseline after cancel', async () => {
    const request = deferred<{
      status: 'saved';
      value: string;
    }>();
    const onSave = jest
      .fn()
      .mockReturnValueOnce(request.promise)
      .mockResolvedValue({
        status: 'saved' as const,
        value: 'unexpected rewrite',
      });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('A');
      hook.result.current.schedule('B');
      jest.advanceTimersByTime(500);
      hook.result.current.schedule('C');
      hook.result.current.cancel();
    });

    await act(async () => {
      request.resolve({ status: 'saved', value: 'B' });
      await request.promise;
      await Promise.resolve();
    });
    await act(async () => {
      await hook.result.current.saveNow();
    });
    await hook.unmount();
    await act(async () => {
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('B');
  });

  it('flushes with bounded retries until the draft is saved', async () => {
    const onSave = jest
      .fn()
      .mockRejectedValueOnce(new Error('temporary failure'))
      .mockResolvedValueOnce({ status: 'retry' as const })
      .mockResolvedValueOnce({
        status: 'saved' as const,
        value: 'draft',
      });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(async () => {
      hook.result.current.markSaved('initial');
      await hook.result.current.flushWithRetry('draft');
    });

    expect(onSave).toHaveBeenCalledTimes(3);
    expect(onSave).toHaveBeenNthCalledWith(1, 'draft');
    expect(onSave).toHaveBeenNthCalledWith(2, 'draft');
    expect(onSave).toHaveBeenNthCalledWith(3, 'draft');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('stops a failed explicit flush without unhandled rejections or timers', async () => {
    const onSave = jest
      .fn()
      .mockRejectedValue(new Error('persistent failure'));
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(async () => {
      hook.result.current.markSaved('initial');
      await hook.result.current.flushWithRetry('draft', 2);
    });

    expect(onSave).toHaveBeenCalledTimes(2);
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);

    await act(() => {
      hook.result.current.cancel();
    });
    await hook.unmount();
    consoleErrorSpy.mockRestore();
  });

  it('flushes a pending value on unmount without updating hook state later', async () => {
    const request = deferred<{
      status: 'saved';
      value: string;
    }>();
    const onSave = jest.fn(() => request.promise);
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('leaving draft');
    });
    await hook.unmount();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('leaving draft');

    await act(async () => {
      request.resolve({
        status: 'saved',
        value: 'leaving draft',
      });
      await request.promise;
      await Promise.resolve();
    });

    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it('retries a failed unmount flush until the draft is saved', async () => {
    const onSave = jest
      .fn()
      .mockRejectedValueOnce(new Error('temporary failure'))
      .mockResolvedValueOnce({ status: 'retry' as const })
      .mockResolvedValueOnce({
        status: 'saved' as const,
        value: 'leaving draft',
      });
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('leaving draft');
    });
    await hook.unmount();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(3);
    expect(onSave).toHaveBeenNthCalledWith(1, 'leaving draft');
    expect(onSave).toHaveBeenNthCalledWith(2, 'leaving draft');
    expect(onSave).toHaveBeenNthCalledWith(3, 'leaving draft');
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
    consoleErrorSpy.mockRestore();
  });

  it('stops retrying an unmount flush after a finite number of attempts', async () => {
    const onSave = jest
      .fn()
      .mockResolvedValue({ status: 'retry' as const });
    const hook = await renderHook(() => useAutoSave<string>({ onSave }));

    await act(() => {
      hook.result.current.markSaved('initial');
      hook.result.current.schedule('leaving draft');
    });
    await hook.unmount();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledTimes(3);
    expect(jest.getTimerCount()).toBe(0);
  });
});
