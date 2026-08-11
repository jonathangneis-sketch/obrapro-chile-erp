export interface Command<T = any> {
  readonly commandId: string;
  readonly type: string;
  readonly timestamp: Date;
  readonly actorId: string;
  readonly correlationId?: string;
  readonly payload: T;
}
