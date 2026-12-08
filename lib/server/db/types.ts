export type DbRow = Record<string, unknown>;

export type DbQueryResult<T = DbRow> = {
  rows: T[];
  rowCount: number | null;
};

export type DbExecutor = {
  query<T = DbRow>(text: string, values?: readonly unknown[]): Promise<DbQueryResult<T>>;
};

export type Db = DbExecutor & {
  exec(sql: string): Promise<void>;
  transaction<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};
