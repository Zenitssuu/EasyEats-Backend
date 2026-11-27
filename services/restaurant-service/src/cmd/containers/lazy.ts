export type Lazy<T> = (() => T) & { created: () => boolean };

export const lazy = <T>(factory: () => T): Lazy<T> => {
  let holder: { value: T } | undefined;
  const get = (): T => {
    holder ??= { value: factory() };
    return holder.value;
  };
  return Object.assign(get, { created: () => holder !== undefined });
};
