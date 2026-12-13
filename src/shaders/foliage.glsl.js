// GPU InstancedMesh 植被：風場搖曳＋背光次表面散射（SSS）
export const FOLIAGE_VERT_PARS = /* glsl */`
uniform float uBend;
`;

export const FOLIAGE_VERT = /* glsl */`
{
  vec3 ip = vec3(0.0);
  #ifdef USE_INSTANCING
    ip = instanceMatrix[3].xyz;
  #endif
  float hgt = max(position.y, 0.0);
  float bend = hgt * hgt * uBend;
  float gust = sin(uTime * 0.6 + ip.x * 0.05) * 0.5 + 0.5;
  float w = sin(uTime * 1.7 + ip.x * 0.37 + ip.z * 0.23) * 0.6 + sin(uTime * 3.3 + ip.z * 0.9 + position.y) * 0.25;
  transformed.x += (w + gust * 0.8) * bend * uWind;
  transformed.z += (w * 0.5 + gust * 0.3) * bend * uWind;
}
`;

export const FOLIAGE_FRAG = /* glsl */`
{
  vec3 Vf = normalize(cameraPosition - vWsPos);
  float back = pow(max(dot(-Vf, uSunDir), 0.0), 3.0) * smoothstep(-0.05, 0.1, uSunDir.y);
  gl_FragColor.rgb += diffuseColor.rgb * uSunColor * back * uSSS;
}
`;
