/// <reference types="vite/client" />

declare module '*.glsl?raw' {
  const src: string;
  export default src;
}

declare module 'troika-three-text' {
  import type * as THREE from 'three';

  export class Text extends THREE.Mesh {
    text: string;
    font: string | null;
    fontSize: number;
    letterSpacing: number;
    lineHeight: number | 'normal';
    maxWidth: number;
    textAlign: 'left' | 'right' | 'center' | 'justify';
    anchorX: number | string;
    anchorY: number | string;
    color: THREE.ColorRepresentation;
    fillOpacity: number;
    outlineWidth: number | string;
    outlineColor: THREE.ColorRepresentation;
    outlineBlur: number | string;
    outlineOpacity: number;
    depthOffset: number;
    sync(callback?: () => void): void;
    dispose(): void;
  }
}

declare module 'yuka' {
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    copy(v: { x: number; y: number; z: number }): this;
    clone(): Vector3;
    distanceTo(v: { x: number; y: number; z: number }): number;
  }

  export class Quaternion {
    x: number;
    y: number;
    z: number;
    w: number;
  }

  export class GameEntity {
    position: Vector3;
    rotation: Quaternion;
    scale: Vector3;
    neighborhoodRadius: number;
    updateNeighborhood: boolean;
    maxSpeed: number;
    setRenderComponent(renderComponent: unknown, callback: (entity: this, renderComponent: any) => void): this;
  }

  export class SteeringBehavior {
    active: boolean;
    weight: number;
  }

  export class SteeringManager {
    add(behavior: SteeringBehavior): this;
    remove(behavior: SteeringBehavior): this;
    clear(): this;
  }

  export class Vehicle extends GameEntity {
    velocity: Vector3;
    maxForce: number;
    mass: number;
    steering: SteeringManager;
    smoother: unknown;
    update(delta: number): this;
  }

  export class AlignmentBehavior extends SteeringBehavior {}
  export class CohesionBehavior extends SteeringBehavior {}
  export class SeparationBehavior extends SteeringBehavior {}
  export class WanderBehavior extends SteeringBehavior {
    constructor(radius?: number, distance?: number, jitter?: number);
  }
  export class SeekBehavior extends SteeringBehavior {
    target: Vector3;
    constructor(target?: Vector3);
  }
  export class ArriveBehavior extends SteeringBehavior {
    target: Vector3;
    deceleration: number;
    tolerance: number;
    constructor(target?: Vector3, deceleration?: number, tolerance?: number);
  }

  export class EntityManager {
    entities: GameEntity[];
    add(entity: GameEntity): this;
    remove(entity: GameEntity): this;
    clear(): this;
    update(delta: number): this;
  }
}
