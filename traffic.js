// Operator-only CLI. No visitor code, raw file names or keys in the web bundle.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
async function request(url, token, body, send) {
  if (!token) throw Error("Missing read-only access token");
  const response = await send(url, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw Error(
      "Report unavailable. Check property permissions and date range. HTTP " +
        response.status,
    );
  const data = await response.json();
  if (data.errors?.length)
    throw Error(
      "Analytics query unavailable. Check zone permissions and plan limits.",
    );
  return data;
}
export async function report(mode, env = process.env, send = fetch) {
  const site = new URL(env.SITE_URL);
  if (
    site.protocol !== "https:" ||
    site.href !== site.origin + "/" ||
    site.hostname.endsWith(".github.io")
  )
    throw Error("Use the production HTTPS origin");
  const now = Date.now();
  if (mode === "search") {
    const property = env.GSC_PROPERTY || site.href;
    if (property !== site.href && property !== "sc-domain:" + site.hostname)
      throw Error("Property does not match SITE_URL");
    const day = (offset) =>
      new Date(now - offset * 86400000).toISOString().slice(0, 10);
    const data = await request(
      "https://www.googleapis.com/webmasters/v3/sites/" +
        encodeURIComponent(property) +
        "/searchAnalytics/query",
      env.GSC_ACCESS_TOKEN,
      {
        startDate: day(9),
        endDate: day(3),
        dimensions: ["query"],
        rowLimit: 100,
        type: "web",
      },
      send,
    );
    return (data.rows || []).map(
      ({ keys, clicks, impressions, ctr, position }) => ({
        keyword: keys[0],
        clicks,
        impressions,
        ctr: (ctr * 100).toFixed(2) + "%",
        position: position.toFixed(2),
      }),
    );
  }
  if (mode !== "traffic") throw Error("Choose search or traffic");
  const zone = env.CF_ZONE_ID;
  if (!/^[a-f0-9]{32}$/i.test(zone)) throw Error("Invalid zone ID");
  const paths = new Set(
    Object.values(JSON.parse(readFileSync("dist/offline.json")).pages)
      .flat()
      .map((x) => x.slice(1)),
  );
  const query =
    "query Pages($zone: String!, $filter: ZoneHttpRequestsAdaptiveGroupsFilter_InputObject!) { viewer { zones(filter: {zoneTag: $zone}) { paths: httpRequestsAdaptiveGroups(filter: $filter, limit: 100, orderBy: [count_DESC]) { count dimensions { clientRequestPath } } } } }";
  const variables = {
    zone,
    filter: {
      datetime_geq: new Date(now - 23 * 3600000).toISOString(),
      datetime_lt: new Date(now).toISOString(),
      clientRequestHTTPHost: site.hostname,
      requestSource: "eyeball",
    },
  };
  const data = await request(
    "https://api.cloudflare.com/client/v4/graphql",
    env.CF_ANALYTICS_TOKEN,
    { query, variables },
    send,
  );
  const result = data.data?.viewer?.zones?.[0]?.paths;
  if (!result) throw Error("No access to this zone");
  return result
    .filter((row) => paths.has(row.dimensions.clientRequestPath))
    .map((row) => ({
      path: row.dimensions.clientRequestPath,
      requests: row.count,
    }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.table(await report(process.argv[2]));
