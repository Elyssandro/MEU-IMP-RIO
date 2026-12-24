/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  EntityManager,
  FollowPathBehavior,
  Path,
  Vector3 as YukaVector3,
  Vehicle,
  WanderBehavior,
} from 'yuka';

export type CitizenRoutine = 'strolling' | 'window_shopping' | 'commuting';

export interface CityAgentSnapshot {
  id: number;
  x: number;
  z: number;
  rotationY: number;
  speed: number;
  routine: CitizenRoutine;
}

interface ManagedCitizen {
  id: number;
  vehicle: Vehicle;
  followPath: FollowPathBehavior;
  wander: WanderBehavior;
  lane: 'south_shop' | 'north_avenue';
  zMin: number;
  zMax: number;
  baseSpeed: number;
  pauseTimer: number;
  pauseCooldown: number;
  routine: CitizenRoutine;
  rotationY: number;
}

/**
 * Autonomous living-city behavioral AI powered by Yuka steering behaviors.
 * Guides pedestrians along urban sidewalks with organic wandering, smooth turns,
 * and storefront window-shopping routines without drifting into traffic lanes.
 */
export class CityBehavioralAI {
  private readonly entityManager = new EntityManager();
  private readonly citizens: ManagedCitizen[] = [];
  private readonly snapshots: CityAgentSnapshot[] = [];

  constructor(count: number) {
    const safeCount = Math.max(0, Math.min(24, Math.floor(count)));

    for (let i = 0; i < safeCount; i++) {
      const isSouthShopLane = i % 2 === 0;
      const direction = i % 4 < 2 ? 1 : -1;
      const laneZ = isSouthShopLane ? 6.9 + ((i % 3) - 1) * 0.45 : 22.8 + ((i % 3) - 1) * 0.5;
      const startX = -32 + ((i * 11.3) % 64);

      const vehicle = new Vehicle();
      vehicle.position.set(startX, 0, laneZ);
      vehicle.maxSpeed = 1.65 + (i % 5) * 0.28;
      vehicle.maxForce = 6.0;
      vehicle.mass = 1.0;

      const path = new Path();
      path.loop = true;
      const waypoints =
        direction > 0
          ? [
              new YukaVector3(-38, 0, laneZ),
              new YukaVector3(-16, 0, laneZ + 0.2),
              new YukaVector3(0, 0, laneZ - 0.15),
              new YukaVector3(16, 0, laneZ + 0.2),
              new YukaVector3(38, 0, laneZ),
              new YukaVector3(38, 0, laneZ + (isSouthShopLane ? 0.45 : -0.45)),
              new YukaVector3(-38, 0, laneZ + (isSouthShopLane ? 0.45 : -0.45)),
            ]
          : [
              new YukaVector3(38, 0, laneZ),
              new YukaVector3(16, 0, laneZ - 0.2),
              new YukaVector3(0, 0, laneZ + 0.15),
              new YukaVector3(-16, 0, laneZ - 0.2),
              new YukaVector3(-38, 0, laneZ),
              new YukaVector3(-38, 0, laneZ + (isSouthShopLane ? 0.45 : -0.45)),
              new YukaVector3(38, 0, laneZ + (isSouthShopLane ? 0.45 : -0.45)),
            ];

      for (const wp of waypoints) {
        path.add(wp);
      }

      const followPath = new FollowPathBehavior(path, 1.8);
      followPath.weight = 1.0;

      const wander = new WanderBehavior();
      wander.radius = 0.5;
      wander.distance = 1.8;
      wander.jitter = 0.3;
      wander.weight = 0.16;

      vehicle.steering.add(followPath);
      vehicle.steering.add(wander);
      vehicle.velocity.set(direction * vehicle.maxSpeed * 0.6, 0, 0);

      this.entityManager.add(vehicle);

      const initialRotY = direction > 0 ? Math.PI / 2 : -Math.PI / 2;
      const routine: CitizenRoutine = i % 3 === 0 ? 'commuting' : 'strolling';

      this.citizens.push({
        id: i,
        vehicle,
        followPath,
        wander,
        lane: isSouthShopLane ? 'south_shop' : 'north_avenue',
        zMin: isSouthShopLane ? 5.9 : 21.8,
        zMax: isSouthShopLane ? 8.1 : 24.2,
        baseSpeed: vehicle.maxSpeed,
        pauseTimer: 0,
        pauseCooldown: 4 + (i % 6) * 2.1,
        routine,
        rotationY: initialRotY,
      });

      this.snapshots.push({
        id: i,
        x: startX,
        z: laneZ,
        rotationY: initialRotY,
        speed: vehicle.maxSpeed,
        routine,
      });
    }
  }

  public getAgentCount(): number {
    return this.citizens.length;
  }

  public step(deltaSeconds: number, shopOperational = false): void {
    const dt = Math.min(0.1, Math.max(0.001, deltaSeconds));

    for (let i = 0; i < this.citizens.length; i++) {
      const c = this.citizens[i];

      if (c.pauseTimer > 0) {
        c.pauseTimer -= dt;
        c.vehicle.maxSpeed = 0.01;
        c.vehicle.velocity.multiplyScalar(0.75);
        // Face the player's storefront while window-shopping
        c.rotationY = Math.PI;
        if (c.pauseTimer <= 0) {
          c.vehicle.maxSpeed = c.baseSpeed;
          c.routine = 'strolling';
          c.pauseCooldown = 9 + (c.id % 5) * 2.5;
        }
      } else {
        c.pauseCooldown -= dt;
        // Citizens on the shopfront sidewalk occasionally pause to admire an operational store
        if (
          shopOperational &&
          c.lane === 'south_shop' &&
          c.pauseCooldown <= 0 &&
          Math.abs(c.vehicle.position.x) < 6.8
        ) {
          c.pauseTimer = 2.6 + (c.id % 3) * 0.85;
          c.routine = 'window_shopping';
        }
      }
    }

    this.entityManager.update(dt);

    for (let i = 0; i < this.citizens.length; i++) {
      const c = this.citizens[i];
      const pos = c.vehicle.position;

      // Keep citizens strictly on sidewalks and within city bounds
      pos.y = 0;
      if (pos.z < c.zMin) {
        pos.z = c.zMin;
        if (c.vehicle.velocity.z < 0) c.vehicle.velocity.z *= -0.4;
      } else if (pos.z > c.zMax) {
        pos.z = c.zMax;
        if (c.vehicle.velocity.z > 0) c.vehicle.velocity.z *= -0.4;
      }
      if (pos.x < -44) pos.x = -44;
      if (pos.x > 44) pos.x = 44;

      const vx = c.vehicle.velocity.x;
      const vz = c.vehicle.velocity.z;
      const speed = Math.hypot(vx, vz);

      if (c.pauseTimer <= 0 && speed > 0.12) {
        c.rotationY = Math.atan2(vx, vz);
      }

      const snap = this.snapshots[i];
      snap.x = pos.x;
      snap.z = pos.z;
      snap.rotationY = c.rotationY;
      snap.speed = c.pauseTimer > 0 ? 0 : speed;
      snap.routine = c.routine;
    }
  }

  public getAgentStates(): ReadonlyArray<CityAgentSnapshot> {
    return this.snapshots;
  }

  public dispose(): void {
    this.entityManager.clear();
    this.citizens.length = 0;
    this.snapshots.length = 0;
  }
}
