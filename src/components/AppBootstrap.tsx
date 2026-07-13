import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

type AppBootstrapProps = {
  children: ReactNode;
  initialize: () => Promise<void>;
};

export function AppBootstrap({ children, initialize }: AppBootstrapProps) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const retry = useCallback(async () => {
    setStatus('loading');
    try {
      await initialize();
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [initialize]);

  useEffect(() => {
    let isMounted = true;

    initialize().then(
      () => {
        if (isMounted) {
          setStatus('ready');
        }
      },
      () => {
        if (isMounted) {
          setStatus('error');
        }
      },
    );

    return () => {
      isMounted = false;
    };
  }, [initialize]);

  if (status === 'ready') {
    return children;
  }

  return (
    <View style={styles.container}>
      {status === 'loading' ? (
        <>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.message}>正在加载本地数据...</Text>
        </>
      ) : (
        <>
          <Text style={styles.title}>本地数据加载失败</Text>
          <Text style={styles.message}>请重试，已有内容不会被清除。</Text>
          <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.button}>
            <Text style={styles.buttonText}>重试</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  message: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    minHeight: 42,
    justifyContent: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
  },
  buttonText: {
    color: colors.onAccent,
    fontWeight: '700',
  },
});
