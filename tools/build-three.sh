#!/bin/sh
# Rebuilds vendor/three-core.min.js: only the parts of Three.js (MIT) the Living Core uses, minified.
# Needs Node. Run from the repository root: sh tools/build-three.sh
set -e
dir=$(mktemp -d); cd "$dir"
npm init -y >/dev/null && npm i --silent three@0.186.1 esbuild@0.25.10
cat > entry.js <<'JS'
export { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, Float32BufferAttribute, Points, LineSegments, Line, Mesh,
  ShaderMaterial, Color, Vector2, Vector3, Matrix4, Quaternion, Euler, AdditiveBlending, NormalBlending, PlaneGeometry, Group, MathUtils, Clock } from "three";
JS
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=eof --outfile=three-core.min.js
cd - >/dev/null && cp "$dir/three-core.min.js" vendor/ && cp "$dir/node_modules/three/LICENSE" vendor/LICENSE-three.txt && echo "vendor/three-core.min.js rebuilt"
