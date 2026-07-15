import { useFocusEffect } from 'expo-router';
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
} from 'react';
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

type HookState = {
  game: SnakeState;
  highScore: number;
  recordToSave: number | null;
  tick: number;
};

type HookAction =
  | { type: 'advance'; random: () => number }
  | { type: 'changeDirection'; direction: Direction }
  | { type: 'loadHighScore'; score: number }
  | { type: 'pause' }
  | { type: 'restart'; game: SnakeState }
  | { type: 'resume' }
  | { type: 'start' };

function reducer(state: HookState, action: HookAction): HookState {
  switch (action.type) {
    case 'advance': {
      const game = advanceGame(state.game, action.random);
      const isNewRecord =
        game.phase === 'gameOver' && game.score > state.highScore;

      return {
        ...state,
        game,
        highScore: isNewRecord ? game.score : state.highScore,
        recordToSave: isNewRecord ? game.score : state.recordToSave,
        tick: state.tick + 1,
      };
    }
    case 'changeDirection':
      return {
        ...state,
        game: queueDirection(state.game, action.direction),
      };
    case 'loadHighScore':
      return {
        ...state,
        highScore: Math.max(state.highScore, action.score),
      };
    case 'pause':
      return state.game.phase === 'running'
        ? {
            ...state,
            game: { ...state.game, phase: 'paused' },
          }
        : state;
    case 'restart':
      return {
        ...state,
        game: { ...action.game, phase: 'running' },
        tick: state.tick + 1,
      };
    case 'resume':
      return state.game.phase === 'paused'
        ? {
            ...state,
            game: { ...state.game, phase: 'running' },
          }
        : state;
    case 'start':
      return state.game.phase === 'idle'
        ? {
            ...state,
            game: { ...state.game, phase: 'running' },
          }
        : state;
  }
}

export function useSnakeGame(options: UseSnakeGameOptions = {}) {
  const createGame = options.createGame;
  const random = options.random ?? Math.random;
  const randomRef = useRef(random);
  const [state, dispatch] = useReducer(
    reducer,
    undefined,
    (): HookState => ({
      game: createGame?.() ?? createInitialGame(random),
      highScore: 0,
      recordToSave: null,
      tick: 0,
    }),
  );

  useEffect(() => {
    randomRef.current = random;
  }, [random]);

  const start = useCallback(() => {
    dispatch({ type: 'start' });
  }, []);

  const pause = useCallback(() => {
    dispatch({ type: 'pause' });
  }, []);

  const resume = useCallback(() => {
    dispatch({ type: 'resume' });
  }, []);

  const restart = useCallback(() => {
    dispatch({
      type: 'restart',
      game: createGame?.() ?? createInitialGame(randomRef.current),
    });
  }, [createGame]);

  const changeDirection = useCallback((direction: Direction) => {
    dispatch({ type: 'changeDirection', direction });
  }, []);

  useEffect(() => {
    let active = true;

    void getSnakeHighScore()
      .then((savedScore) => {
        if (active) {
          dispatch({ type: 'loadHighScore', score: savedScore });
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (state.game.phase !== 'running') {
      return undefined;
    }

    const timer = setTimeout(() => {
      dispatch({ type: 'advance', random: randomRef.current });
    }, getTickDelay(state.game.score));

    return () => clearTimeout(timer);
  }, [state.game.phase, state.game.score, state.tick]);

  useEffect(() => {
    if (state.recordToSave === null) {
      return;
    }

    void saveSnakeHighScore(state.recordToSave).catch(() => undefined);
  }, [state.recordToSave]);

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
    game: state.game,
    highScore: state.highScore,
    pause,
    restart,
    resume,
    start,
  };
}
