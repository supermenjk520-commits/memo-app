import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  getSnakeHighScore,
  saveSnakeHighScore,
} from '@/db/repository';
import {
  advanceGame,
  createInitialGame,
  getTickDelay,
  queueDirection,
} from './engine';
import type { Direction, SnakeState } from './types';

type UseSnakeGameOptions = {
  createGame?: () => SnakeState;
  random?: () => number;
};

export function useSnakeGame({
  createGame = createInitialGame,
  random = Math.random,
}: UseSnakeGameOptions = {}) {
  const createGameRef = useRef(createGame);
  const randomRef = useRef(random);
  const [game, setGame] = useState(() => createGameRef.current());
  const [highScore, setHighScore] = useState(0);
  const [tick, setTick] = useState(0);

  createGameRef.current = createGame;
  randomRef.current = random;

  const start = useCallback(() => {
    setGame((current) =>
      current.phase === 'idle'
        ? { ...current, phase: 'running' }
        : current,
    );
  }, []);

  const pause = useCallback(() => {
    setGame((current) =>
      current.phase === 'running'
        ? { ...current, phase: 'paused' }
        : current,
    );
  }, []);

  const resume = useCallback(() => {
    setGame((current) =>
      current.phase === 'paused'
        ? { ...current, phase: 'running' }
        : current,
    );
  }, []);

  const restart = useCallback(() => {
    setGame({
      ...createGameRef.current(),
      phase: 'running',
    });
    setTick((current) => current + 1);
  }, []);

  const changeDirection = useCallback((direction: Direction) => {
    setGame((current) => queueDirection(current, direction));
  }, []);

  useEffect(() => {
    let active = true;

    void getSnakeHighScore()
      .then((savedScore) => {
        if (active) {
          setHighScore((current) => Math.max(current, savedScore));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (game.phase !== 'running') {
      return undefined;
    }

    const timer = setTimeout(() => {
      setGame((current) => advanceGame(current, randomRef.current));
      setTick((current) => current + 1);
    }, getTickDelay(game.score));

    return () => clearTimeout(timer);
  }, [game.phase, game.score, tick]);

  useEffect(() => {
    if (game.phase !== 'gameOver' || game.score <= highScore) {
      return;
    }

    setHighScore(game.score);
    void saveSnakeHighScore(game.score).catch(() => undefined);
  }, [game.phase, game.score, highScore]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        pause();
      }
    });

    return () => subscription.remove();
  }, [pause]);

  useFocusEffect(
    useCallback(
      () => () => {
        pause();
      },
      [pause],
    ),
  );

  return {
    changeDirection,
    game,
    highScore,
    pause,
    restart,
    resume,
    start,
  };
}
