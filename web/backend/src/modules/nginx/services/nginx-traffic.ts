// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/** Reads where NGINX sends its traffic: `upstream {}` pools and direct proxies. */

export type TrafficBalance = "round_robin" | "least_conn" | "ip_hash" | "other";

export interface TrafficEntry {
  /** Pool name, or the site's first `server_name` for a direct proxy. */
  name: string;
  kind: "pool" | "direct";
  servers: string[];
  /** How a pool spreads requests; a direct proxy has nothing to spread. */
  balance: TrafficBalance | null;
  /** Whether the public side answers over HTTPS. */
  ssl: boolean;
  file: string;
  /** File name alone, as Sites shows it. */
  site: string;
}

/** `#` starts a comment only at the start of a word, never inside a URL. */
const withoutComments = (content: string) => content.replace(/(^|[\s;{}])#.*$/gm, "$1");

/** Bodies of every `server { … }`, with their nested locations. */
function serverBlocks(content: string): string[] {
  const blocks: string[] = [];
  const opening = /(?:^|[\s;{}])server\s*\{/g;
  while (opening.exec(content)) {
    const start = opening.lastIndex;
    let depth = 1, end = start;
    for (; end < content.length && depth > 0; end++) {
      if (content[end] === "{") depth++;
      else if (content[end] === "}") depth--;
    }
    blocks.push(content.slice(start, depth ? end : end - 1));
    opening.lastIndex = end;
  }
  return blocks;
}

function balanceOf(body: string): TrafficBalance {
  const method = body.match(/(?:^|[\s;])(least_conn|ip_hash|hash|random|least_time)\b/)?.[1];
  if (!method) return "round_robin";
  return method === "least_conn" || method === "ip_hash" ? method : "other";
}

/** `http://127.0.0.1:3000/api/` → `127.0.0.1:3000`; an HTTPS origin says so. */
function originOf(target: string): string {
  const [, scheme = "http", rest = target] = target.match(/^(https?):\/\/(.*)$/i) ?? [];
  const unix = rest.match(/^unix:[^:]+/)?.[0];
  const host = unix ?? rest.replace(/[/?].*$/, "");
  return scheme.toLowerCase() === "https" ? `https://${host}` : host;
}

export function readTraffic(sites: ReadonlyArray<{ name: string; file: string; content: string }>): TrafficEntry[] {
  const files = sites.map((site) => ({ ...site, content: withoutComments(site.content) }));
  const pools: TrafficEntry[] = [];
  for (const { name: site, file, content } of files) {
    for (const match of content.matchAll(/(?:^|[\s;{}])upstream\s+([^\s{]+)\s*\{([^}]*)\}/g)) {
      const body = match[2]!;
      pools.push({
        name: match[1]!, kind: "pool", balance: balanceOf(body), ssl: false, file, site,
        servers: [...body.matchAll(/(?:^|[\s;])server\s+([^;]+);/g)].map((server) => server[1]!.trim()),
      });
    }
  }
  // A pool may be declared in one file and used from another.
  const poolByName = new Map(pools.map((pool) => [pool.name, pool]));
  const direct = new Map<string, TrafficEntry>();
  for (const site of files) {
    for (const block of serverBlocks(site.content)) {
      const ssl = /(?:^|[\s;{}])listen\s+[^;]*\bssl\b/.test(block) || /(?:^|[\s;{}])ssl_certificate\s/.test(block);
      const name = block.match(/(?:^|[\s;{}])server_name\s+([^\s;]+)/)?.[1] ?? site.name;
      for (const match of block.matchAll(/(?:^|[\s;{}])proxy_pass\s+([^;]+);/g)) {
        const origin = originOf(match[1]!.trim());
        const pool = poolByName.get(origin.replace(/^https:\/\//, ""));
        if (pool) { pool.ssl ||= ssl; continue; }
        // The HTTP and HTTPS halves of a site are one row.
        const key = JSON.stringify([site.file, name]);
        const entry = direct.get(key) ?? { name, kind: "direct" as const, servers: [], balance: null, ssl: false, file: site.file, site: site.name };
        entry.ssl ||= ssl;
        if (!entry.servers.includes(origin)) entry.servers.push(origin);
        direct.set(key, entry);
      }
    }
  }
  return [...pools, ...direct.values()];
}
