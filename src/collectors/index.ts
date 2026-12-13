import type { SourcesConfig } from "@config/sources";
import { createAshbyCollector } from "./ashby";
import { createGithubIssuesCollector, type GithubCollectorDeps } from "./github-issues";
import { createGreenhouseCollector } from "./greenhouse";
import { createHimalayasCollector } from "./himalayas";
import { createJobicyCollector } from "./jobicy";
import { createLeverCollector } from "./lever";
import { createRemotiveCollector } from "./remotive";
import type { Collector } from "./types";

export function buildCollectors(
  config: SourcesConfig,
  deps: GithubCollectorDeps,
): Collector<unknown>[] {
  return [
    ...config.greenhouse.map((board) => createGreenhouseCollector(board, deps)),
    ...config.lever.map((site) => createLeverCollector(site, deps)),
    ...config.ashby.map((board) => createAshbyCollector(board, deps)),
    ...config.github.map((repo) => createGithubIssuesCollector(repo, deps)),
    ...config.remotive.map((query) => createRemotiveCollector(query, deps)),
    ...config.jobicy.map((query) => createJobicyCollector(query, deps)),
    ...config.himalayas.map((query) => createHimalayasCollector(query, deps)),
  ];
}
