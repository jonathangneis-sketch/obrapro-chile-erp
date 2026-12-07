export interface Query<T = unknown> {
  readonly queryId: string;
  readonly type: string;
  readonly timestamp: Date;
  readonly actorId: string;
  readonly payload: T;
}
