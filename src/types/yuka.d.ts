/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

declare module 'yuka' {
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    multiplyScalar(s: number): this;
  }

  export class Path {
    loop: boolean;
    add(waypoint: Vector3): this;
  }

  export class SteeringBehavior {
    weight: number;
    active: boolean;
  }

  export class FollowPathBehavior extends SteeringBehavior {
    constructor(path?: Path, nextWaypointDistance?: number);
  }

  export class WanderBehavior extends SteeringBehavior {
    radius: number;
    distance: number;
    jitter: number;
    constructor(radius?: number, distance?: number, jitter?: number);
  }

  export class SteeringManager {
    add(behavior: SteeringBehavior): this;
    remove(behavior: SteeringBehavior): this;
  }

  export class Vehicle {
    position: Vector3;
    velocity: Vector3;
    maxSpeed: number;
    maxForce: number;
    mass: number;
    steering: SteeringManager;
  }

  export class EntityManager {
    add(entity: Vehicle): this;
    remove(entity: Vehicle): this;
    clear(): this;
    update(delta: number): this;
  }
}
