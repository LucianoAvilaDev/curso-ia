import { searchConfigSchema, type SearchConfig } from "./types.js";
import { semanticSearchV100 } from "./semantic_search_v1.0.0.js";
import { semanticSearchV110 } from "./semantic_search_v1.1.0.js";
import { semanticSearchV120 } from "./semantic_search_v1.2.0.js";
import { semanticSearchV130 } from "./semantic_search_v1.3.0.js";
const registry: Record<string, SearchConfig> = {
  [semanticSearchV100.version]: semanticSearchV100,
  [semanticSearchV110.version]: semanticSearchV110,
  [semanticSearchV120.version]: semanticSearchV120,
  [semanticSearchV130.version]: semanticSearchV130,
};

export const ACTIVE_VERSION = "semantic_search_v1.3.0";

function validateRegistry(): void {
  for (const [key, config] of Object.entries(registry)) {
    const result = searchConfigSchema.safeParse(config);

    if (!result.success) {
      throw new Error(
        `Configuração inválida em ${key}:\n` +
          result.error.issues
            .map((i) => `- ${i.path.join(".")}: ${i.message}`)
            .join("\n"),
      );
    }

    if (key !== config.version) {
      throw new Error(
        `Chave do registro (${key}) diferente da versão do arquivo (${config.version})`,
      );
    }
  }
}

validateRegistry();

export function getSearchConfig(version: string): SearchConfig {
  const config = registry[version];

  if (!config) {
    throw new Error(
      `Versão não encontrada: ${version}\n` +
        `Versões disponíveis: ${Object.keys(registry).join(", ")}`,
    );
  }

  return config;
}

export function listSearchConfigVersions(): string[] {
  return Object.keys(registry);
}

export const searchConfig: SearchConfig = getSearchConfig(ACTIVE_VERSION);
