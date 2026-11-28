/**
 * Saltline procedural audio catalog bundle binding DSP assets to the generic engine audio runtime.
 * Saltline 声音资产包：将程序化 SFX/音乐目录注入通用引擎音频运行时。
 */

import { createAudioEngine } from '../../../engine/audio/runtime.js';
import type { AudioCatalogBundle, AudioModule, GameContext } from '../../../engine/core/types.js';
import { Go, a_, i_, r_ } from './music.js';

export const SALTLINE_IMPACT_BY_SURFACE: Record<string, string> = {
  metal: 'impact_metal',
  concrete: 'impact_concrete',
  wood: 'impact_wood',
  water: 'impact_water',
  glass: 'impact_glass',
  dirt: 'impact_concrete',
  rubber: 'impact_wood',
};

export const SALTLINE_STEP_BY_SURFACE: Record<string, string> = {
  metal: 'step_metal',
  water: 'step_water',
  concrete: 'step_concrete',
  wood: 'step_concrete',
  dirt: 'step_concrete',
  glass: 'step_concrete',
  rubber: 'step_concrete',
};

export const SALTLINE_DEFERRED_SOUNDS = new Set([
  'thunder',
  'foghorn',
  'objective',
  'objective_all',
  'complete',
  'death',
  'explosion',
  'rifle_tail_in',
  'gull_die',
  'hound_die',
  'relay_cut',
  'container_bang',
  'ear_ring',
]);

export const SALTLINE_PRIORITY_ORDER = [
  'ir_outdoor',
  'ir_shed',
  'rain',
  'whiz',
  'reload_magout',
  'reload_magin',
  'reload_bolt',
  'shell_bounce',
  'impact_concrete',
  'impact_metal',
  'land',
  'jump',
  'hurt',
  'music_drone',
  'wind',
  'music_motif',
  'impact_enemy',
  'impact_wood',
  'impact_water',
  'impact_glass',
  'ricochet',
  'gull_rotor',
  'hound_servo',
  'alert',
  'telegraph',
  'gull_fire',
  'hound_fire',
  'hound_step',
  'ui_click',
  'ui_hover',
  'sea',
  'rain_interior',
  'relay_hum',
  'gull_die',
  'hound_die',
  'explosion',
  'ear_ring',
  'death',
  'music_ost',
  'music_perc',
  'music_brass',
  'relay_cut',
  'objective',
  'thunder',
  'objective_all',
  'complete',
  'gull_cry',
  'halyard',
  'foghorn',
  'container_bang',
] as const;

export const SALTLINE_MUSIC_LAYERS = [
  'music_drone',
  'music_ost',
  'music_perc',
  'music_brass',
  'music_motif',
] as const;

export const SALTLINE_AUDIO_CATALOG: AudioCatalogBundle = {
  catalog: Go,
  aliases: i_,
  renderSync: r_,
  renderStepped: a_,
  priorityOrder: SALTLINE_PRIORITY_ORDER,
  musicLayers: SALTLINE_MUSIC_LAYERS,
  deferredSounds: SALTLINE_DEFERRED_SOUNDS,
  impactBySurface: SALTLINE_IMPACT_BY_SURFACE,
  stepBySurface: SALTLINE_STEP_BY_SURFACE,
};

export function createSaltlineAudio(ctx: GameContext): Promise<AudioModule> {
  return createAudioEngine(ctx, SALTLINE_AUDIO_CATALOG);
}
