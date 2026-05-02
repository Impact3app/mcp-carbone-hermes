import { ServiceError } from "./error-service.js";

export type AdeMeFactor = {
  id: string;
  name: string;
  factor: number;
  unit: string;
  category: string;
  source: string;
  raw: Record<string, unknown>;
};

type SearchResult = {
  query_used: string | null;
  queries_tested: string[];
  selected: (AdeMeFactor & { quality: { score: number; grade: "A" | "B" | "C" | "D" | "E"; comments: string[] } }) | null;
  candidates: Array<AdeMeFactor & { quality: { score: number; grade: "A" | "B" | "C" | "D" | "E"; comments: string[] } }>;
};

const DATASET = process.env.ADEME_DATASET ?? "base-carboner";
const BASE_URL = process.env.ADEME_BASE_URL ?? "https://data.ademe.fr/api/records/1.0/search/";

function normalize(text = "") {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s.,/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toNumber(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  const cleaned = String(value)
    .replace(/\s/g, "")
    .replace(",", ".")
    .replace(/[^\d.-]/g, "");

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function firstDefined<T>(...values: Array<T | null | undefined | "">) {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== "") {
      return value;
    }
  }

  return null;
}

function stringifyFields(fields: Record<string, unknown>) {
  return normalize(Object.values(fields).join(" "));
}

function isLikelyUnitMatch(unit = "", expectedUnit = "") {
  const current = normalize(unit);
  const expected = normalize(expectedUnit);

  if (!expected) {
    return true;
  }

  if (expected === "kg") {
    return current.includes("kg") || current.includes("kilogramme");
  }

  if (expected === "t.km") {
    return (
      current.includes("t.km") ||
      current.includes("tkm") ||
      current.includes("tonne.km") ||
      current.includes("tonne km")
    );
  }

  if (expected === "kwh") {
    return current.includes("kwh");
  }

  return current.includes(expected);
}

async function fetchAdemeRecords(query: string, rows = 100, start = 0) {
  const url = new URL(BASE_URL);
  url.searchParams.set("dataset", DATASET);
  url.searchParams.set("rows", String(rows));
  url.searchParams.set("start", String(start));

  if (query) {
    url.searchParams.set("q", query);
  }

  const response = await fetch(url, {
    headers: {
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new ServiceError("ADEME_FETCH_ERROR", `ADEME request failed with status ${response.status}.`, 502);
  }

  const data = (await response.json()) as { records?: Array<{ recordid: string; fields?: Record<string, unknown> }> };
  return data.records ?? [];
}

async function searchAdeme(query: string, rows = 100) {
  const direct = await fetchAdemeRecords(query, rows);

  if (direct.length > 0) {
    return direct;
  }

  const fallbackPages = [0, 100, 200, 300];
  const allRecords = (
    await Promise.all(fallbackPages.map((start) => fetchAdemeRecords("", 100, start)))
  ).flat();

  const queryWords = normalize(query)
    .split(" ")
    .filter((word) => word.length > 2);

  return allRecords.filter((record) => {
    const haystack = stringifyFields(record.fields ?? {});
    return queryWords.some((word) => haystack.includes(word));
  });
}

function extractFactor(record: { recordid: string; fields?: Record<string, unknown> }): AdeMeFactor {
  const fields = record.fields ?? {};

  const factorCandidates = [
    fields.co2f,
    fields.CO2f,
    fields.emission_de_co2,
    fields.emission_ges,
    fields.facteur_d_emission,
    fields.facteur_emission,
    fields.valeur_facteur,
    fields.valeur,
    fields.total_poste_non_decompose,
    fields.total_poste_decompose,
    fields.total,
    fields.impact
  ];

  let factor = factorCandidates.map(toNumber).find((value) => value !== null) ?? null;

  if (factor === null) {
    for (const [key, value] of Object.entries(fields)) {
      const parsed = toNumber(value);
      const normalizedKey = normalize(key);

      if (
        parsed !== null &&
        (normalizedKey.includes("co2") ||
          normalizedKey.includes("ges") ||
          normalizedKey.includes("emission") ||
          normalizedKey.includes("facteur") ||
          normalizedKey.includes("total"))
      ) {
        factor = parsed;
        break;
      }
    }
  }

  return {
    id: record.recordid,
    name:
      (firstDefined(
        fields.nom_base_carbone,
        fields.nom,
        fields.libelle,
        fields.poste,
        fields.nom_attribut_fr,
        fields.name,
        fields.titre
      ) as string | null) ?? "Facteur ADEME non nommé",
    factor: factor ?? 0,
    unit:
      (firstDefined(fields.unite_fr, fields.unite, fields.unite_facteur, fields.unite_declaree, fields.unit) as string | null) ??
      "unité non précisée",
    category:
      (firstDefined(fields.categorie, fields.type_ligne, fields.type_de_facteur) as string | null) ?? "catégorie non précisée",
    source: "ADEME Base Carbone",
    raw: fields
  };
}

function scoreFactor(item: AdeMeFactor, expectedUnit = "", query = "") {
  let score = 0;
  const comments: string[] = [];
  const itemUnit = normalize(item.unit);
  const itemName = normalize(item.name);
  const normalizedQuery = normalize(query);

  if (item.factor > 0) score += 30;
  else comments.push("Facteur nul ou negatif exclu.");

  if (item.unit !== "unité non précisée") score += 20;
  else comments.push("Unite non precisee.");

  if (expectedUnit && isLikelyUnitMatch(itemUnit, expectedUnit)) score += 25;
  else if (expectedUnit) comments.push("Unite potentiellement non alignee.");

  if (item.name !== "Facteur ADEME non nommé") score += 15;

  const words = normalizedQuery.split(" ").filter((word) => word.length > 2);
  if (words.some((word) => itemName.includes(word))) score += 15;

  let grade: "A" | "B" | "C" | "D" | "E" = "E";
  if (score >= 85) grade = "A";
  else if (score >= 70) grade = "B";
  else if (score >= 50) grade = "C";
  else if (score >= 30) grade = "D";

  return { score, grade, comments };
}

export function simplifyMaterial(input = "") {
  const text = normalize(input);

  if (text.includes("verre")) return "verre";
  if (text.includes("aluminium") || text.includes("alu") || text.includes("canette")) return "aluminium";
  if (text.includes("acier") || text.includes("inox") || text.includes("galvanise")) return "acier";
  if (text.includes("carton") || text.includes("papier")) return "carton";
  if (text.includes("pet")) return "plastique PET";
  if (text.includes("plastique") || text.includes("polypropylene") || text.includes("pp")) return "plastique";
  if (text.includes("bois") || text.includes("palette")) return "bois";
  if (text.includes("cuivre")) return "cuivre";

  return input;
}

export function simplifyTransportMode(input = "") {
  const text = normalize(input);

  if (text.includes("camion") || text.includes("routier") || text.includes("semi") || text.includes("route")) {
    return "transport routier";
  }
  if (text.includes("maritime") || text.includes("bateau") || text.includes("navire")) return "transport maritime";
  if (text.includes("aerien") || text.includes("avion")) return "transport aérien";
  if (text.includes("train") || text.includes("rail") || text.includes("ferroviaire")) {
    return "transport ferroviaire";
  }

  return input;
}

export function buildMaterialQueries(material = "") {
  const simple = simplifyMaterial(material);
  const queries = [simple, `${simple} kg`, `${simple} fabrication`, `${simple} matière`, `${simple} emballage`];

  if (normalize(material).includes("recycl")) {
    queries.unshift(`${simple} recyclé`, `${simple} recycle`);
  }

  return [...new Set(queries.filter(Boolean))];
}

export function buildTransportQueries(mode = "") {
  const simple = simplifyTransportMode(mode);

  return [
    simple,
    `${simple} marchandise`,
    `${simple} marchandises`,
    `${simple} t.km`,
    "transport routier marchandises",
    "transport routier"
  ].filter((value, index, items) => value && items.indexOf(value) === index);
}

export async function findBestFactor(queries: string[], expectedUnit = ""): Promise<SearchResult> {
  const tested: string[] = [];

  for (const query of queries) {
    const records = await searchAdeme(query, 100);
    tested.push(query);

    const candidates = records
      .map(extractFactor)
      .filter((item) => Number.isFinite(item.factor) && item.factor > 0)
      .map((item) => ({
        ...item,
        quality: scoreFactor(item, expectedUnit, query)
      }))
      .sort((left, right) => right.quality.score - left.quality.score);

    if (candidates.length > 0) {
      return {
        query_used: query,
        queries_tested: tested,
        selected: candidates[0],
        candidates: candidates.slice(0, 5)
      };
    }
  }

  return {
    query_used: null,
    queries_tested: tested,
    selected: null,
    candidates: []
  };
}
