import Matter from "matter-js";

export interface LooseProp {
  x: number;
  y: number;
  width: number;
  height: number;
  // Stage pixels and degrees per second
  vx: number;
  vy: number;
  spin: number;
}

/** Bake a single release in stage coordinates. Props on different depth
 * planes can use different floors. The renderer can seek without a solver. */
export function releaseProps(props: LooseProp[], floorY: number, seconds: number) {
  const fps = 60;
  const engine = Matter.Engine.create({ positionIterations: 10, enableSleeping: true });
  engine.gravity.y = 1.65;
  const floor = Matter.Bodies.rectangle(0, floorY + 50, 10000, 100, { isStatic: true });
  const bodies = props.map(({ x, y, width, height, vx, vy, spin }) => {
    const body = Matter.Bodies.rectangle(x, y, width, height, {
      restitution: 0.34, friction: 0.46, frictionAir: 0.005, chamfer: { radius: 8 },
    });
    Matter.Body.setVelocity(body, { x: vx / fps, y: vy / fps });
    Matter.Body.setAngularVelocity(body, spin * Math.PI / 180 / fps);
    return body;
  });
  Matter.Composite.add(engine.world, [floor, ...bodies]);
  const round = (v: number) => Math.round(v * 100) / 100;
  const snapshot = () => bodies.map((b) => ({
    x: round(b.position.x), y: round(b.position.y), angle: round(b.angle * 180 / Math.PI),
  }));
  const frames = [snapshot()];
  const hits: { tick: number; index: number; x: number; speed: number }[] = [];
  let tick = 0;
  Matter.Events.on(engine, "collisionStart", ({ pairs }) => {
    for (const { bodyA, bodyB, collision } of pairs) {
      if (bodyA !== floor && bodyB !== floor) continue;
      const body = bodyA === floor ? bodyB : bodyA;
      if (body.velocity.y < 2) continue;
      hits.push({
        tick, index: bodies.indexOf(body), speed: round(body.velocity.y * fps),
        x: round(collision.supports[0]?.x ?? body.position.x),
      });
    }
  });
  for (tick = 1; tick <= Math.ceil(seconds * fps); tick++) {
    Matter.Engine.update(engine, 1000 / fps);
    frames.push(snapshot());
  }
  return { fps, frames, hits };
}
