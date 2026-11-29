// TEMPORARY proof module — shows the chain passes images between modules.
import type { ModuleParams } from '../../engine/types';

export interface InvertParams extends ModuleParams {
  amount: number;
}

export const invertDefaults = (): InvertParams => ({ enabled: false, amount: 1 });
