import { z } from "zod";

export { z };

type Parser = {
  parse(input: unknown): unknown;
};

export type ActionContext = {
  db<T = unknown>(): any;
  blobs: any;
  inference: any;
  invalidateQueries(): void;
};

export type ActionDefinition = {
  description?: string;
  request: Parser;
  response: Parser;
  handler: (ctx: ActionContext, args: any) => unknown | Promise<unknown>;
};

export type ActionsModule = Record<string, ActionDefinition>;

export function defineAction<T extends ActionDefinition>(definition: T): T {
  return definition;
}
