import type {FC} from 'react';
import {AskScene} from './ask';
import {Ch1Scene} from './ch1';
import {Ch2Scene} from './ch2';
import {CheckScene} from './check';
import {DoneScene} from './done';
import {DraftScene} from './draft';
import {HookScene} from './hook';
import {PickScene} from './pick';

export const SCENES: Record<string, FC> = {
  hook: HookScene,
  ch1: Ch1Scene,
  draft: DraftScene,
  ch2: Ch2Scene,
  check: CheckScene,
  pick: PickScene,
  done: DoneScene,
  ask: AskScene,
};
