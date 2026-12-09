import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';

import { storage } from './storage';

/**
 * Small UI sounds (Dec 8, user: a soft "plop" when the sauce drop snaps off, a light sizzle when the refresh is done,
 * pops for the hidden bean party). Made in-house (assets/sounds, generated tones, no licences involved).
 *
 * - Silent mode wins: playsInSilentMode is false, so nothing plays with the iPhone silent switch on or an Android
 *   phone on silent / vibrate.
 * - mixWithOthers: never pauses the student's music or a video in another app.
 * - My profile → Settings → Sounds turns them off for good (saved as rb_sounds).
 */
const SOURCES = {
  plop: require('../../assets/sounds/plop.wav'),
  sizzle: require('../../assets/sounds/sizzle.wav'),
  pop: require('../../assets/sounds/pop.wav'),
} as const;
type Name = keyof typeof SOURCES;

const KEY = 'rb_sounds';
let on = true;
let started = false;
const players = new Map<string, AudioPlayer>();
const listeners = new Set<(v: boolean) => void>();

/** Once at app start: read the setting and set the audio mode. */
export async function initSounds() {
  if (started) return;
  started = true;
  try {
    on = (await storage.get(KEY)) !== '0';
  } catch {
    on = true;
  }
  listeners.forEach((l) => l(on));
  await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

/** Plays a sound quietly; `slot` lets the same sound overlap itself (the party pops). Never throws. */
export function playSound(name: Name, volume = 0.5, slot = 0) {
  if (!on) return;
  try {
    const id = `${name}:${slot}`;
    let p = players.get(id);
    if (!p) {
      p = createAudioPlayer(SOURCES[name]);
      players.set(id, p);
    }
    p.volume = volume;
    void p.seekTo(0);
    p.play();
  } catch {
    // sound is a nice extra; never break the app for it
  }
}

export function setSoundsOn(v: boolean) {
  on = v;
  listeners.forEach((l) => l(v));
  void storage.set(KEY, v ? '1' : '0').catch(() => {});
}

/** For the Sounds switch on My profile. */
export function useSoundsOn(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(on);
  useEffect(() => {
    listeners.add(setV);
    return () => {
      listeners.delete(setV);
    };
  }, []);
  return [v, setSoundsOn];
}
