/**
 * المعالجة السينمائية النهائية — تدرّج لوني، تظليل حواف، حبيبات فيلم.
 * 🅰️ الوكيل ١
 *
 * خفيفة عمدًا: تمريرة واحدة على الشاشة كلها. الأثر يجب أن يُحسّ ولا يُرى.
 */

import * as THREE from 'three';

export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.9 },
    uGrain: { value: 0.045 },
    /** انزياح نحو المغرة في الظلال والذهبي في الضياء */
    uWarm: { value: 0.16 },
    /** صبغة الكَسْر — ترتفع لحظة وقوع الخطأ */
    uKasr: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision mediump float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uWarm;
    uniform float uKasr;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;

      // تدرّج لوني: ظلال مغرة، ضياء ذهبي، خفض تشبّع الأزرق
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.29, 0.21, 0.15);
      vec3 lightTint  = vec3(1.00, 0.90, 0.72);
      vec3 graded = mix(c * mix(shadowTint * 3.0, vec3(1.0), smoothstep(0.0, 0.35, l)),
                        c * lightTint,
                        smoothstep(0.45, 1.0, l));
      c = mix(c, graded, uWarm * 4.0);

      // صبغة الكَسْر — العالم يبرد ويشحب حين يقع الخطأ
      if (uKasr > 0.001) {
        vec3 cold = vec3(l) * vec3(0.42, 0.56, 0.66);
        c = mix(c, cold, clamp(uKasr, 0.0, 1.0) * 0.75);
      }

      // تظليل الحواف
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette;
      c *= clamp(vig, 0.0, 1.0);

      // حبيبات فيلم خفيفة
      float g = hash(vUv * 900.0 + fract(uTime) * 97.0) - 0.5;
      c += g * uGrain;

      gl_FragColor = vec4(c, 1.0);
    }
  `,
};
