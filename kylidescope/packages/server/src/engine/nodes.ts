export type ComputeFunction = (data: unknown, params: Record<string, unknown>) => unknown;

export const defaultNodes: Record<string, ComputeFunction> = {
  uppercase: (data) => String(data).toUpperCase(),
  reverse: (data) => String(data).split('').reverse().join(''),
  increment: (data, params) => {
    const n = Number(data);
    return isNaN(n) ? data : n + (Number(params.by) || 1);
  },
  noop: (data) => data,
};
