#!/usr/bin/env bash
# Prepare the static site's media from existing demo exports. No rendering or uploads.
set -euo pipefail
source_dir=${1:?Provide the demo-assets directory}
target_dir=${2:?Provide a separate output directory}
mkdir -p "$target_dir"
if [[ "$source_dir" -ef "$target_dir" ]]; then
  echo "Keep previews separate from original exports." >&2
  exit 1
fi
shopt -s nullglob

for source in "$source_dir"/{films-v1-*,storytime-v3-2-*,worlds-v3-1-*,gallery-*,niche-*,hero}.mp4; do
  [[ -f "$source" ]] || continue
  name=${source##*/}
  case "$name" in
    films-v1-*)
      # The release holds reviewed web cuts. Prepare them from local masters
      # once, then only remux the already compact files on the Pages runner.
      if (( $(wc -c < "$source") <= 3000000 )); then
        codecs=(-c copy)
      else
        duration=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$source")
        rate=$(awk -v t="$duration" 'BEGIN { r=int(21800/t)-96; print (r<1700 ? r : 1700) }')
        codecs=(-vf 'scale=960:960:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos'
          -c:v libx264 -preset medium -threads 2 -pix_fmt yuv420p -crf 22
          -maxrate "${rate}k" -bufsize "${rate}k" -g 60 -c:a aac -b:a 96k)
      fi
      ;;
    storytime-*|worlds-*)
      # Keep the full timeline for the caption tracks. Bound bitrate peaks and
      # seek distance, including during fast cuts and crowd scenes.
      codecs=(-vf 'scale=960:-2:flags=lanczos' -c:v libx264 -preset veryfast
        -threads 2 -pix_fmt yuv420p -crf 25 -maxrate 560k -bufsize 800k
        -g 60 -c:a aac -ac 1 -b:a 64k)
      ;;
    *) codecs=(-c copy) ;; # Already small. Move the index without losing quality.
  esac
  ffmpeg -nostdin -v error -y -threads 2 -i "$source" -map 0:v:0 -map '0:a:0?' \
    "${codecs[@]}" -map_metadata -1 -movflags +faststart "$target_dir/$name"
  bytes=$(wc -c < "$target_dir/$name")
  printf '%s %d bytes\n' "$name" "$bytes"
  if (( bytes > 3000000 )); then
    echo "Preview exceeds the 3 MB limit: $name" >&2
    exit 1
  fi
done
if [[ -f "$source_dir/gallery-podcast.mp3" ]]; then
  cp "$source_dir/gallery-podcast.mp3" "$target_dir/"
fi
