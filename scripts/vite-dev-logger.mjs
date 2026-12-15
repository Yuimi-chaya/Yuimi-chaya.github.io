import { inspect } from "node:util";

export const viteDevLogger = {
  name: "yuimi:vite-dev-logger",
  apply: "serve",
  configureServer({ config: { logger } }) {
    const report = logger.error.bind(logger);
    logger.error = (message, options) => {
      if (typeof message === "string") return report(message, options);
      return report(inspect(message), options);
    };
  }
};
