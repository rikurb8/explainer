#!/bin/sh
# Side by side: HyperFrames left, Remotion right, HyperFrames audio. Render both first.
set -e
cd "$(dirname "$0")"
ffmpeg -y -v error -i ../hyperframes/video.mp4 -i video.mp4 \
  -filter_complex "[0:v][1:v]hstack[v]" -map "[v]" -map 0:a -shortest compare.mp4
echo "Wrote $(pwd)/compare.mp4 (HyperFrames left, Remotion right)"
