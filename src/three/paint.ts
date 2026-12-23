import * as THREE from "three";
import type { Look } from "@/lib/worlds";

const raw = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
const make = (l: Look) => ({
  // cores em sRGB cru, para os shaders que não passam pelo tone mapping
  center: raw(l.field.center),
  edge: raw(l.field.edge),
  beam: raw(l.field.beam),
  capRaw: raw(l.keys.cap),
  printRaw: raw(l.keys.print),
  spark: raw(l.light.spark),
  frame: new THREE.Color(l.body.frame),
  back: new THREE.Color(l.body.back),
  logo: new THREE.Color(l.body.logo),
  cap: new THREE.Color(l.keys.cap),
  hit: new THREE.Color(l.keys.hit),
  print: new THREE.Color(l.keys.print),
});

const cache = new Map<Look, ReturnType<typeof make>>();
/** Cores de um ambiente já convertidas; cada ambiente é convertido uma vez só. */
export function paintOf(look: Look) {
  let p = cache.get(look);
  if (!p) cache.set(look, (p = make(look)));
  return p;
}
