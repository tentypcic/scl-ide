import { Parser } from '../core/engine.js';
import { hasCall } from './debug-values.js';

export function condition(text) {
  const parser = new Parser(text),
    expr = parser.expression();
  parser.need('EOF');
  if (hasCall(expr)) throw Error('Warunek nie może wywoływać funkcji.');
  return expr;
}
export function sample(machine, watches) {
  const values = Object.create(null);
  for (const name of watches) {
    try {
      const { v } = machine.read(name);
      if (typeof v === 'number' || typeof v === 'boolean') values[name] = Number(v);
    } catch {
      /* missing signals are gaps */
    }
  }
  return { time: machine.now, values };
}
export function exercise(machine, steps) {
  if (!Array.isArray(steps) || !steps.length || steps.length > 500)
    throw Error('Wymagane 1–500 kroków testu.');
  const positions = new Map();
  let total = 0,
    assertions = 0;
  for (const [index, step] of steps.entries()) {
    const { set = {}, cycles = 1, expect = {} } = step;
    if (!Number.isInteger(cycles) || cycles < 1 || (total += cycles) > 100000)
      throw Error('Limit 100 000 cykli na test.');
    for (const [name, value] of Object.entries(set)) machine.write(name, value);
    for (let i = 0; i < cycles; i++) {
      if (step.cylinder) {
        const { valve, extended, retracted, travelMs } = step.cylinder;
        const output = machine.read(valve).v;
        if (
          typeof output !== 'boolean' ||
          !Number.isFinite(travelMs) ||
          travelMs <= 0 ||
          typeof machine.read(extended).v !== 'boolean'
        )
          throw Error('Siłownik wymaga sygnałów BOOL i dodatniego travelMs.');
        const pos = Math.max(
          0,
          Math.min(travelMs, (positions.get(valve) ?? 0) + (output ? 1 : -1) * machine.dt),
        );
        positions.set(valve, pos);
        machine.write(extended, pos === travelMs);
        if (retracted) machine.write(retracted, pos === 0);
      }
      machine.scan();
    }
    for (const [name, value] of Object.entries(expect)) {
      const actual = machine.read(name).v;
      if (actual !== value)
        throw Error('Krok ' + (index + 1) + ' · ' + name + ' = ' + actual + ' · oczekiwano ' + value);
      assertions++;
    }
  }
  return { total, assertions };
}
