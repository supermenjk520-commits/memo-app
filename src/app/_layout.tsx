import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppBootstrap } from '@/components/AppBootstrap';
import { initializeDatabase } from '@/db/repository';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <AppBootstrap initialize={initializeDatabase}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="note/[id]" options={{ title: '编辑笔记' }} />
        <Stack.Screen name="snake" options={{ title: '贪吃蛇' }} />
      </Stack>
    </AppBootstrap>
  );
}
