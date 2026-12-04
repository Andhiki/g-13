/** Round-trip counts for a database client. One trip per statement or batch call. */
export type RoundTripStats = { roundTrips: number; statements: number };

/**
 * Wraps a D1 binding so tests can assert how many round trips a program makes.
 *
 * D1 charges one network round trip per executed statement, and one for a
 * `batch` however many statements it carries, so this counts the calls a
 * request actually makes rather than the SQL it runs.
 */
export function countingDatabase(db: D1Database): {
  client: D1Database;
  stats: RoundTripStats;
} {
  const stats: RoundTripStats = { roundTrips: 0, statements: 0 };
  const realByProxy = new WeakMap<object, D1PreparedStatement>();

  const wrapStatement = (statement: D1PreparedStatement): D1PreparedStatement => {
    const proxy = {
      bind: (...values: unknown[]) => wrapStatement(statement.bind(...(values as never[]))),
      first: (colName?: string) => {
        stats.roundTrips++;
        stats.statements++;
        return colName === undefined ? statement.first() : statement.first(colName);
      },
      run: () => {
        stats.roundTrips++;
        stats.statements++;
        return statement.run();
      },
      all: () => {
        stats.roundTrips++;
        stats.statements++;
        return statement.all();
      },
      raw: () => {
        stats.roundTrips++;
        stats.statements++;
        return statement.raw();
      },
    };
    realByProxy.set(proxy, statement);
    return proxy as unknown as D1PreparedStatement;
  };

  const client = {
    prepare: (query: string) => wrapStatement(db.prepare(query)),
    batch: (statements: D1PreparedStatement[]) => {
      stats.roundTrips++;
      stats.statements += statements.length;
      // Miniflare serialises its statements, so hand back the real ones.
      const real = statements.map(
        (statement) => realByProxy.get(statement as unknown as object) ?? statement,
      );
      return db.batch(real);
    },
    exec: (query: string) => db.exec(query),
    dump: () => db.dump(),
  } as unknown as D1Database;

  return { client, stats };
}
