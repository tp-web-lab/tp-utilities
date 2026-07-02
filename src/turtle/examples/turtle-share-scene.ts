import { Turtle } from '../turtle.js';

function square(t: Turtle, side: number): void {
  for (let i = 0; i < 4; i += 1) {
    t.forward(side).left(90);
  }
}

Turtle.clearScene();

const red = new Turtle({ x: -80, y: 0, style: { stroke: '#dc2626', beginMs: 0 } });
const green = new Turtle({ x: 40, y: 0, style: { stroke: '#16a34a', beginMs: 200 } });

square(red, 50);
square(green, 50);

const svg = Turtle.renderSceneSvg({ width: 700, height: 280, background: 'white' });
console.log(svg);