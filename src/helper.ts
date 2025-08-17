import { writeFile, writeFileSync } from "fs";
import { join } from "path";

type WithAsyncFn<T = unknown> = () => T | Promise<T>;
type WithAsyncReturn<TData, TError> = Promise<{
  response: TData | null;
  error: TError | unknown;
}>;
export async function withAsync<TData = unknown, TError = unknown>(
  fn: WithAsyncFn<TData>,
  finalFn?: () => void
): WithAsyncReturn<TData, TError> {
  try {
    if (typeof fn !== "function")
      throw new Error("The first argument must be a function");

    const response = await fn();

    if ((response as any)?.error) {
      return {
        error: (response as any).error,
        response: null,
      };
    }
    return {
      response,
      error: null,
    };
  } catch (error) {
    return {
      error,
      response: null,
    };
  } finally {
    finalFn?.();
  }
}
export function pad(num: number | string, length: number) {
  var str = "" + num;
  while (str.length < length) {
    str = "0" + str;
  }
  return str;
}
export const getDateString = (date: Date) => {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}-${pad(
    date.getDate(),
    2
  )}`;
};

export const writeLog = (str: any) => {
  const filePath = Intl.DateTimeFormat("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(new Date())
    .replace(/[\s\/\,\:]/g, "");
  writeFileSync(
    join(__dirname, "data", `${filePath}.json`),
    JSON.stringify(str),
    { flag: "w+" }
  );
};
