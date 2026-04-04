import OpenAI from "openai";

let cachedClient: OpenAI | null | undefined;

export function getOpenAIClient() {
  if (cachedClient !== undefined) {
    return cachedClient;
  }

  if (!process.env.OPENAI_API_KEY) {
    cachedClient = null;
    return cachedClient;
  }

  cachedClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  return cachedClient;
}

export function isLiveAnalysisEnabled() {
  if (process.env.ANALYSIS_MODE === "mock") {
    return false;
  }

  return Boolean(getOpenAIClient());
}
