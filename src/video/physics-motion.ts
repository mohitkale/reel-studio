import Matter from "matter-js";
import type { PhysicsCue } from "./physics";

const { Engine, Bodies, Body, Composite, Constraint, Events } = Matter;
const fps = 60;
const round = (value: number) => Math.round(value * 100) / 100;
type Shape = { kind: "ball" | "tile" | "crate"; w: number; h: number };

/** Bake in a 600 px stage, measured up from the floor. Only transforms and
 * contacts cross into the player. No Matter ids or wall-clock timestamps. */
export function physicsMotion(cue: PhysicsCue, reduced = false) {
  const engine = Engine.create({ positionIterations: 10, constraintIterations: 4 });
  engine.gravity.y = cue.gravity ?? 1;
  const shapes: Shape[] = [];
  const bodies: Matter.Body[] = [];
  const hits: { tick: number; x: number; y: number }[] = [];
  const frames: number[][] = [];
  const pivot = cue.preset === "pendulum" ? { x: 300, y: -335 } : undefined;
  const wall = { isStatic: true };
  Composite.add(engine.world, [
    Bodies.rectangle(300, 40, 760, 80, wall),
    Bodies.rectangle(-40, -500, 80, 1000, wall),
    Bodies.rectangle(640, -500, 80, 1000, wall),
  ]);

  const drop = cue.preset === "bounce";
  const tiles = cue.preset === "dominoes";
  const r = tiles ? 28 : 40;
  const ball = Bodies.circle(pivot ? 60 : 48, pivot ? pivot.y : drop ? -320 : -120, r, {
    density: tiles ? 0.0015 : 0.004,
    restitution: cue.bounce ?? (drop ? 0.76 : 0.35),
    frictionAir: 0.002,
  });
  bodies.push(ball);
  shapes.push({ kind: "ball", w: 2 * r, h: 2 * r });
  if (pivot) {
    Composite.add(engine.world, Constraint.create({
      pointA: pivot, bodyB: ball, length: 240, stiffness: 1,
    }));
  } else {
    Body.setVelocity(ball, { x: drop ? 3.3 : tiles ? 14 : 15, y: 0 });
  }

  if (tiles) {
    for (let i = 0; i < 7; i++) {
      bodies.push(Bodies.rectangle(146 + i * 50, -60, 18, 120, {
        friction: 1, frictionStatic: 12, frictionAir: 0.001,
      }));
      shapes.push({ kind: "tile", w: 18, h: 120 });
    }
  } else if (!drop) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < (pivot ? 1 : 2); i++) {
        bodies.push(Bodies.rectangle(330 + 80 * i, -35 - 70 * row, 70, 70));
        shapes.push({ kind: "crate", w: 70, h: 70 });
      }
    }
  }
  Composite.add(engine.world, bodies);
  let tick = 0;
  Events.on(engine, "collisionStart", ({ pairs }) => {
    for (const { bodyA, bodyB, collision } of pairs) {
      const point = collision.supports[0];
      // Discard resting contacts, and coalesce a pile-up into one flash.
      if (!point || tick - (hits.at(-1)?.tick ?? -10) < 7) continue;
      if (Math.max(bodyA.speed, bodyB.speed) < 1.6) continue;
      if (!hits.length && (bodyA !== ball && bodyB !== ball)) continue;
      if (!drop && !hits.length && (bodyA.isStatic || bodyB.isStatic)) continue;
      hits.push({ tick, x: round(point.x), y: round(point.y) });
    }
  });
  const snapshot = () => frames.push(bodies.flatMap((b) => [
    round(b.position.x), round(b.position.y), round(b.angle * 180 / Math.PI),
  ]));
  snapshot();
  if (!reduced) {
    for (tick = 1; tick <= fps * 5; tick++) {
      Engine.update(engine, 1000 / fps);
      snapshot();
    }
  }
  return { fps, at: cue.at ?? 0, shapes, pivot, frames, hits };
}
