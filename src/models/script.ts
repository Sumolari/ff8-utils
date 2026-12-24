export type Comparison = '==' | '!=' | '<' | '<=' | '>' | '>=';
export type ScriptPart = 'init' | 'turn' | 'beforeHit' | 'counter' | 'death';

/** Null is an enemy that the site does not have. */
export interface EnemyTarget {
  enemy: string | null;
}
/** A target with the status, or without it. */
export interface StatusTarget {
  side: string | EnemyTarget;
  status: string;
  not?: true;
}
export interface VariableTarget {
  variable: number;
}
export type ScriptTarget =
  | string
  | EnemyTarget
  | StatusTarget
  | VariableTarget
  | { character: string }
  | { position: number };

export interface Condition {
  type: string;
  not?: true;
  who?: ScriptTarget;
  comparison?: Comparison;
  value?: number | string;
}

/** An ability in the low, medium and high levels, for example "spell:fire" or "attack:12". */
export type Use = [string | null, string | null, string | null];
export interface UseStep {
  use: Use;
  target: ScriptTarget;
}
export interface ActionStep {
  do: string;
  name?: string | number;
  value?: string | number;
}
/** The branch without conditions is for all the other cases. */
export interface Branch {
  when?: Condition[];
  steps: Step[];
}
export interface IfStep {
  if: Branch[];
}
/** With less than 100% in total, the enemy can do nothing. */
export interface RandomStep {
  random: [percentage: number, steps: Step[]][];
}
export type Step = UseStep | ActionStep | IfStep | RandomStep;
export type Behavior = Partial<Record<ScriptPart, Step[]>>;
