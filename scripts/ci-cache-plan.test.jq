include "ci-cache-plan";

def cache($id; $ref; $key; $day):
  {id: $id, ref: $ref, key: $key, created_at: ("2026-12-0" + ($day | tostring) + "T12:00:00.000Z")};

def build($id; $platform; $day):
  cache($id; "refs/heads/main";
    ("next-" + $platform + "-v24.24.0-" + ("a" * 64) + "-" + ("b" * 64)); $day);

build(2; "Linux-X64"; 2) as $linux |
cache(17; "refs/heads/main"; ("next-Linux-" + ("a" * 64) + "-" + ("b" * 64)); 1) as $legacy |
[
  build(1; "Linux-X64"; 4),
  build(5; "Windows-X64"; 3),
  $linux,
  (build(3; "Linux-X64"; 3) | .key |= sub("v24.24.0"; "v24.25.0")),
  build(4; "Windows-X64"; 1),
  build(6; "Windows-X64"; 2),
  build(7; "Linux-ARM64"; 1),
  $linux,
  cache(8; "refs/heads/main"; "node-cache-Linux-x64-npm-example"; 1),
  cache(9; "refs/heads/main"; "pages-media-example"; 1),
  cache(10; "refs/heads/main"; "next-Linux-X64-other"; 1),
  cache(11; "refs/tags/v1"; $linux.key; 1),
  cache(12; "refs/heads/feature"; $linux.key; 1),
  cache(13; "refs/pull/42/merge"; $linux.key; 1),
  cache(14; "refs/pull/42/merge"; "node-cache-Linux"; 1),
  cache(15; "refs/pull/42/head"; $linux.key; 1),
  cache(16; "refs/pull/42/merge-extra"; $linux.key; 1),
  $legacy,
  cache(18; "refs/tags/v1"; $legacy.key; 1)
] as $rows |
($rows | candidates) == [["42", 13], ["42", 14], ["main", 2], ["main", 4], ["main", 17]]
and ([$legacy, build(19; "Windows-X64"; 3), build(20; "Linux-ARM64"; 2)] | candidates) == []
and ([$linux] | candidates) == []
and ([] | candidates) == []
