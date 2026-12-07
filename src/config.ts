export const clientConfig = {
  polling: {
    translation: {
      intervalMs: 500,
      maxAttempts: 60,
    },
    nextBatch: {
      intervalMs: 500,
      maxAttempts: 60,
    },
    focusedContext: {
      intervalMs: 500,
      maxAttempts: 60,
    },
    workspaceUpdate: {
      intervalMs: 1000,
    },
  },
} as const;

export const serverConfig = {
  retention: {
    resultLifetimeMs: 5 * 60 * 1000,
    workspaceLifetimeMs: 2 * 60 * 60 * 1000,
  },
} as const;
