# Entries come from all pages of the Actions caches API, in arbitrary order.
# Return [scope, cache ID]. Numeric scopes still require a live closed PR.
def compiler:
  select(.ref == "refs/heads/main")
  | select(.created_at | test("^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}(\\.[0-9]+)?Z$"))
  | (.key | capture("^next-(?<platform>(Linux|Windows)-(X64|ARM64))-v[0-9]+\\.[0-9]+\\.[0-9]+-[a-f0-9]{64}-[a-f0-9]{64}$")) as $match
  | {id, platform: $match.platform, created: (.created_at | rtrimstr("Z"))};

def candidates:
  unique_by(.id) |
  # Never trim a PR by age. The caller skips all open and reopened PRs.
  (map((.ref | capture("^refs/pull/(?<pr>[1-9][0-9]*)/merge$")) as $match
       | [$match.pr, .id]) | sort) as $pulls |
  # Keep the latest two generations per OS/architecture, even when Node or
  # dependency versions change. Unknown formats expire by GitHub's normal policy.
  (map(compiler) | group_by(.platform)) as $groups |
  ($groups | map(
    sort_by(.created, .id) | reverse | .[2:][] | ["main", .id]
  )) as $old |
  # The previous X64 key had neither architecture nor Node version. Wait
  # for its replacement on that OS before retiring the obsolete format.
  (map(select(.ref == "refs/heads/main")
       | (.key | capture("^next-(?<os>Linux|Windows)-[a-f0-9]{64}-[a-f0-9]{64}$")) as $legacy
       | select(any($groups[]; .[0].platform == ($legacy.os + "-X64")))
       | ["main", .id])) as $obsolete |
  $pulls + $old + $obsolete;
