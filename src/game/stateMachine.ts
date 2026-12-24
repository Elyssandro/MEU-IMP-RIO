/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { assign, createActor, setup } from 'xstate';

export type GameScreenState = 'TITLE_MENU' | 'SELECT_ENTERPRISE' | 'PLAYING';
export type WorkdayPhase = 'morning' | 'midday' | 'rush' | 'closing';

export interface GameLifecycleContext {
  activeDay: number;
  workdayPhase: WorkdayPhase;
}

export type GameLifecycleEvent =
  | { type: 'START_NEW_GAME' }
  | { type: 'CONTINUE_GAME'; day: number }
  | { type: 'CONFIRM_ENTERPRISE'; day?: number }
  | { type: 'CANCEL_ENTERPRISE' }
  | { type: 'RETURN_TO_MENU' }
  | { type: 'SYNC_WORKDAY'; day: number; hour: number };

export function resolveWorkdayPhase(hour: number): WorkdayPhase {
  if (hour < 11.5) return 'morning';
  if (hour < 15.5) return 'midday';
  if (hour < 19.5) return 'rush';
  return 'closing';
}

export const gameLifecycleMachine = setup({
  types: {
    context: {} as GameLifecycleContext,
    events: {} as GameLifecycleEvent,
  },
}).createMachine({
  id: 'imperioComercialLifecycle',
  initial: 'TITLE_MENU',
  context: {
    activeDay: 1,
    workdayPhase: 'morning',
  },
  states: {
    TITLE_MENU: {
      on: {
        START_NEW_GAME: {
          target: 'SELECT_ENTERPRISE',
        },
        CONTINUE_GAME: {
          target: 'PLAYING',
          actions: assign({
            activeDay: ({ event }) => Math.max(1, event.day),
            workdayPhase: () => 'morning' as WorkdayPhase,
          }),
        },
      },
    },
    SELECT_ENTERPRISE: {
      on: {
        CONFIRM_ENTERPRISE: {
          target: 'PLAYING',
          actions: assign({
            activeDay: ({ event }) => Math.max(1, event.day ?? 1),
            workdayPhase: () => 'morning' as WorkdayPhase,
          }),
        },
        CANCEL_ENTERPRISE: {
          target: 'TITLE_MENU',
        },
      },
    },
    PLAYING: {
      on: {
        RETURN_TO_MENU: {
          target: 'TITLE_MENU',
        },
        SYNC_WORKDAY: {
          actions: assign({
            activeDay: ({ event }) => Math.max(1, event.day),
            workdayPhase: ({ event }) => resolveWorkdayPhase(event.hour),
          }),
        },
      },
    },
  },
});

export function createGameLifecycleActor() {
  return createActor(gameLifecycleMachine);
}
