import { Vector2, type PerspectiveCamera } from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

export function readingFocus(camera: PerspectiveCamera) {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      tDepth: { value: null },
      resolution: { value: new Vector2() },
      cameraNear: { value: camera.near },
      cameraFar: { value: camera.far },
      paperDepth: { value: 0 },
      strength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <packing>
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform vec2 resolution;
      uniform float cameraNear;
      uniform float cameraFar;
      uniform float paperDepth;
      uniform float strength;
      varying vec2 vUv;

      float distanceAt(vec2 uv) {
        return -perspectiveDepthToViewZ(texture2D(tDepth, uv).r, cameraNear, cameraFar);
      }

      void main() {
        vec4 center = texture2D(tDiffuse, vUv);
        float distance = distanceAt(vUv);
        if (distance <= paperDepth) {
          gl_FragColor = center;
          return;
        }

        vec2 radius = strength / resolution * smoothstep(paperDepth, paperDepth + 0.22, distance);
        vec4 sum = center;
        float weight = 1.0;
        for (int i = 0; i < 28; i++) {
          float angle = float(i) * 2.39996323;
          float ring = sqrt((float(i) + 0.5) / 28.0);
          vec2 offset = vec2(cos(angle), sin(angle)) * ring * radius;
          vec2 pixel = clamp(floor((vUv + offset) * resolution), vec2(0.0), resolution - 1.0);
          vec2 sampleUv = (pixel + 0.5) / resolution;
          // Background pixels must never sample the foreground sheet at its edge.
          if (distanceAt(sampleUv) > paperDepth) {
            sum += texture2D(tDiffuse, sampleUv);
            weight += 1.0;
          }
        }
        gl_FragColor = sum / weight;
      }
    `,
  });
}
