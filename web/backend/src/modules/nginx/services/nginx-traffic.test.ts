// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it, vi } from "vitest";
import { nginxSitesService } from "./nginx-sites.service.js";
import { readTraffic } from "./nginx-traffic.js";

const site = (content: string, name = "app") => ({ name, file: `/etc/nginx/sites-available/${name}`, content });
const proxy = (servers: string[], extra = {}) => nginxSitesService.generateProxyConfig({
  domain: "app.example.com", aliases: [], upstreams: servers.map((server) => ({ server })),
  balance: "round_robin", websocket: false, forceHttps: false, enabled: true, ...extra,
} as never);

describe("NGINX traffic", () => {
  it("lists a proxy the panel creates with a single origin", () => {
    expect(readTraffic([site(proxy(["127.0.0.1:3000"]))])).toEqual([
      { name: "app.example.com", kind: "direct", servers: ["127.0.0.1:3000"], balance: null, ssl: false, file: "/etc/nginx/sites-available/app", site: "app" },
    ]);
  });

  it("lists a generated pool once, with its balancing", () => {
    const rows = readTraffic([site(proxy(["10.0.0.1:80", "10.0.0.2:80"], { balance: "least_conn" }))]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "app_example_com_pool", kind: "pool", servers: ["10.0.0.1:80", "10.0.0.2:80"], balance: "least_conn" });
  });

  it("joins the HTTP and HTTPS halves and every location of a site", () => {
    const rows = readTraffic([site(`
      server { listen 80; server_name a.com www.a.com; location / { proxy_pass http://127.0.0.1:3000; } }
      server {
        listen [::]:443 ssl http2; server_name a.com;
        location / { proxy_pass http://127.0.0.1:3000; }
        location /api/ { if ($x) { return 404; } proxy_pass http://127.0.0.1:4000/v1/; }
        location /s { proxy_pass http://unix:/run/app.sock:/; }
        location /e { proxy_pass https://origin.example.net/path; }
      }`)]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "a.com", ssl: true, servers: ["127.0.0.1:3000", "127.0.0.1:4000", "unix:/run/app.sock", "https://origin.example.net"] });
  });

  it("takes HTTPS for a pool from the site that uses it, even in another file", () => {
    const rows = readTraffic([
      site("upstream web-pool { ip_hash; server 10.0.0.1:80 weight=2; # server 10.0.0.9:80;\n server 10.0.0.2:80; }", "pools.conf"),
      site("server { listen 443 ssl; server_name b.com; location / { proxy_pass http://web-pool; } }", "b"),
    ]);
    expect(rows).toEqual([{ name: "web-pool", kind: "pool", balance: "ip_hash", ssl: true, file: "/etc/nginx/sites-available/pools.conf", site: "pools.conf", servers: ["10.0.0.1:80 weight=2", "10.0.0.2:80"] }]);
  });

  it("ignores comments and sites without a proxy", () => {
    expect(readTraffic([
      site("server { listen 80; root /var/www; }\n# server { proxy_pass http://old; }\n"),
      site("", "empty"),
      site("server { listen 80; # proxy_pass http://127.0.0.1:1;\n return 404; }", "off"),
    ])).toEqual([]);
  });

  it("falls back to the file name when a site has no server_name", () => {
    expect(readTraffic([site("server { location / { proxy_pass http://$backend; } }", "default")])[0])
      .toMatchObject({ name: "default", servers: ["$backend"] });
  });

  it("follows enabled links, whatever their name, and leaves out disabled sites", async () => {
    const list = vi.spyOn(nginxSitesService, "listSitesWithContent").mockResolvedValue([
      { ...site(proxy(["127.0.0.1:3000"])), enabled: true },
      { ...site(proxy(["127.0.0.1:4000"]), "api.conf"), enabled: false },
      { ...site(proxy(["127.0.0.1:1"]), "app.before-2026"), enabled: false },
    ] as never);
    const executor = { exec: vi.fn(async () => ({ stdout: "/etc/nginx/sites-available/app\n/etc/nginx/sites-available/api.conf\n", stderr: "", exitCode: 0 })), target: { id: "t" } };
    expect((await nginxSitesService.listUpstreams(executor as never)).map((row) => row.servers)).toEqual([["127.0.0.1:3000"], ["127.0.0.1:4000"]]);
    list.mockRestore();
  });
});
