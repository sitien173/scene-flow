import type {FC} from 'react';
import {ChatScene} from './chat';
import {ChecklistScene} from './checklist';
import {CounterScene} from './counter';
import {DashboardScene} from './dashboard';
import {DiagramScene} from './diagram';
import {KineticScene} from './kinetic';
import {LaptopScene} from './laptop';
import {PromptScene} from './prompt';

export const SCENES: Record<string, FC> = {
  prompt: PromptScene,
  chat: ChatScene,
  checklist: ChecklistScene,
  counter: CounterScene,
  diagram: DiagramScene,
  dashboard: DashboardScene,
  laptop: LaptopScene,
  kinetic: KineticScene,
};
