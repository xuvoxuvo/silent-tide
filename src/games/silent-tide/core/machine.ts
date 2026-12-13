/**
 * XState v5 deterministic chapter & puzzle progression state machine for 《无声之潮 / The Silent Tide》 (`silent-tide`).
 * Prevents invalid puzzle states and cleanly coordinates Prologue -> Chapter 1 (and future Ch.2..Ch.7).
 *
 * 基于 XState v5 的章节与谜题状态机：严格管控序章·梦 → 第一章·起点（及后续 8 章）进度流转。
 */

import { assign, createActor, setup } from 'xstate';
import type { ChapterId } from './events.js';

export interface FishMachineContext {
  currentChapter: ChapterId;
  echoCount: number;
  pulseSeenInVillage: boolean;
  stonesRaised: boolean;
  prologueFinished: boolean;
  ch1ArchLit: boolean;
}

export type FishMachineEvent =
  | { type: 'START_GAME'; chapter?: ChapterId }
  | { type: 'CAST_ECHO' }
  | { type: 'RAISE_STONES' }
  | { type: 'REACH_SPIRIT_TREE' }
  | { type: 'ENTER_CHAPTER'; chapter: ChapterId }
  | { type: 'REVEAL_VILLAGE_VEINS' }
  | { type: 'LIGHT_VILLAGE_ARCH' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'RETURN_TITLE' };

export const fishGameMachine = setup({
  types: {
    context: {} as FishMachineContext,
    events: {} as FishMachineEvent,
  },
}).createMachine({
  id: 'theFishNarrative',
  initial: 'title',
  context: {
    currentChapter: 'prologue',
    echoCount: 0,
    pulseSeenInVillage: false,
    stonesRaised: false,
    prologueFinished: false,
    ch1ArchLit: false,
  },
  states: {
    title: {
      on: {
        START_GAME: [
          {
            guard: ({ event }) => event.chapter === 'ch1_departure',
            target: 'ch1_departure',
            actions: assign({ currentChapter: 'ch1_departure' }),
          },
          {
            target: 'prologue',
            actions: assign({ currentChapter: 'prologue', stonesRaised: false, prologueFinished: false }),
          },
        ],
      },
    },
    prologue: {
      initial: 'awaken',
      on: {
        CAST_ECHO: {
          actions: assign({ echoCount: ({ context }) => context.echoCount + 1 }),
        },
        ENTER_CHAPTER: [
          {
            guard: ({ event }) => event.chapter === 'ch1_departure',
            target: 'ch1_departure',
            actions: assign({ currentChapter: 'ch1_departure', pulseSeenInVillage: false, ch1ArchLit: false }),
          },
        ],
        RETURN_TITLE: 'title',
      },
      states: {
        awaken: {
          on: {
            RAISE_STONES: {
              target: 'stonesRaised',
              actions: assign({ stonesRaised: true }),
            },
          },
        },
        stonesRaised: {
          on: {
            REACH_SPIRIT_TREE: {
              target: 'transitioning',
              actions: assign({ prologueFinished: true }),
            },
          },
        },
        transitioning: {},
      },
    },
    ch1_departure: {
      initial: 'awakenVillage',
      on: {
        CAST_ECHO: {
          actions: assign({ echoCount: ({ context }) => context.echoCount + 1 }),
        },
        ENTER_CHAPTER: [
          {
            guard: ({ event }) => event.chapter === 'prologue',
            target: 'prologue',
            actions: assign({ currentChapter: 'prologue', stonesRaised: false, prologueFinished: false }),
          },
        ],
        RETURN_TITLE: 'title',
      },
      states: {
        awakenVillage: {
          on: {
            REVEAL_VILLAGE_VEINS: {
              target: 'veinsRevealed',
              actions: assign({ pulseSeenInVillage: true }),
            },
          },
        },
        veinsRevealed: {
          on: {
            LIGHT_VILLAGE_ARCH: {
              target: 'departed',
              actions: assign({ ch1ArchLit: true }),
            },
          },
        },
        departed: {},
      },
    },
  },
});

export function createFishMachineActor() {
  const actor = createActor(fishGameMachine);
  actor.start();
  return actor;
}

export type FishMachineActor = ReturnType<typeof createFishMachineActor>;
