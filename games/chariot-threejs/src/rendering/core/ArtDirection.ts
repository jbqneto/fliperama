import * as THREE from 'three';

export const ART_DIRECTION = {
  palette: {
    limestone: 0xd7c29a,
    limestoneShadow: 0xa68e68,
    arenaShadow: 0x5a5144,
    terracotta: 0x9b5938,
    bronze: 0x9c6a32,
    vegetation: 0x5f7045,
    sky: 0x8fb5c4,
    factionRed: 0xc44b43,
    factionBlue: 0x4f88c7,
    factionGreen: 0x55a85a,
    factionWhite: 0xe8dfc5,
    atmosphericHaze: 0xb7c7bd,
    darkWood: 0x3b2b1f,
    skin: 0xc9976c,
  },
  lighting: {
    sun: 0xffe3b0,
    fillSky: 0xfff2d5,
    fillGround: 0x4b4f35,
  },
  fog: { near: 70, far: 175 },
} as const;

export function createFog(): THREE.Fog {
  return new THREE.Fog(
    ART_DIRECTION.palette.atmosphericHaze,
    ART_DIRECTION.fog.near,
    ART_DIRECTION.fog.far,
  );
}
