/**
 * Procedural 3D props catalog entry point — registers structure, cargo, and heavy-equipment builders.
 * 程序化 3D 道具库入口：汇总注册结构件、货物堆叠与工程机械构建器。
 */

import { PROP_SIZES, registerProp, createProps, showcase } from './registry.js';
import { registerStructures } from './structures.js';
import { registerCargo } from './cargo.js';
import { registerEquipment } from './equipment.js';

registerStructures(registerProp);
registerCargo(registerProp);
registerEquipment(registerProp);

export {
  showcase as AA,
  PROP_SIZES as Gi,
  createProps as Yg,
  registerProp as _i,
  PROP_SIZES,
  createProps,
  registerProp,
  showcase,
};
