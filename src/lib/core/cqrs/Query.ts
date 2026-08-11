export interface Query<T = any> {
  readonly queryId: string;
  readonly type: string;
  readonly timestamp: Date;
  readonly actorId: string;
  readonly payload: T;
}
