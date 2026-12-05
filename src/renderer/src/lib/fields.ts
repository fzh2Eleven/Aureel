const EMPTY_FIELD = Object.freeze({}) as Record<string, never>;

export const FIELDS: any = new Proxy(
  {},
  {
    get() {
      return EMPTY_FIELD;
    },
  }
);
