/**
 * The cast of the vox edition (2026-11-17, "Thế giới Chứng Vịt"): the duck (the trader, the channel's mascot), the
 * shark (cá mập: the big money) and the sheep (tâm lý bầy đàn: the crowd; `herd` is three of them). Every character is
 * a vector rig — one drawing, every emotion a set of parameters — so it never drifts between emotions, and an emotion
 * change redraws only the parts that differ.
 */
import type {Part} from './kit.ts';
import {DUCK_BOX, DUCK_EMOTIONS, DUCK_ORDER, drawDuck} from './duck.ts';
import {SHARK_BOX, SHARK_EMOTIONS, SHARK_ORDER, drawShark} from './shark.ts';
import {HERD_BOX, SHEEP_BOX, SHEEP_EMOTIONS, SHEEP_ORDER, drawHerd, drawSheep} from './sheep.ts';

export type Character = {
  id: string;
  name: string;
  box: {w: number; h: number};
  /** The head's width in rig units (the reel keeps it ≥ 180 px on the 1080 frame). */
  headW: number;
  emotions: Record<string, {vi: string; story?: string}>;
  order: string[];
  draw: (emo: string) => Part[];
};

export const CAST: Record<string, Character> = {
  duck: {id: 'duck', name: 'Vịt', box: DUCK_BOX, headW: 156, emotions: DUCK_EMOTIONS, order: DUCK_ORDER, draw: drawDuck},
  shark: {id: 'shark', name: 'Cá mập', box: SHARK_BOX, headW: 158, emotions: SHARK_EMOTIONS, order: SHARK_ORDER, draw: drawShark},
  // the sheep's head: its wool tuft, 1.15 × 134 units wide (the face inside it is 120)
  sheep: {id: 'sheep', name: 'Cừu', box: SHEEP_BOX, headW: 154, emotions: SHEEP_EMOTIONS, order: SHEEP_ORDER, draw: drawSheep},
  herd: {id: 'herd', name: 'Bầy cừu', box: HERD_BOX, headW: 154, emotions: SHEEP_EMOTIONS, order: SHEEP_ORDER, draw: drawHerd},
};

/** The rig's parts for one emotion of one character (null for an unknown character). */
export const charParts = (who: string, emo: string): Part[] | null => (CAST[who] ? CAST[who].draw(emo) : null);
