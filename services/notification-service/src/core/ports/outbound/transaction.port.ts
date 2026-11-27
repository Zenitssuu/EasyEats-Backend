export type TransactionPort = {
  run<T>(fn: () => Promise<T>): Promise<T>;
};
