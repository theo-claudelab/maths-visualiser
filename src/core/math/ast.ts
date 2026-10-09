import type { Fraction } from './fraction';

/** Expression tree produced by the parser. `group` records brackets the user typed. */
export type Node =
  | { type: 'num'; value: Fraction; raw: string }
  | { type: 'var'; name: string }
  | { type: 'neg'; arg: Node }
  | { type: 'add'; left: Node; right: Node }
  | { type: 'sub'; left: Node; right: Node }
  | { type: 'mul'; left: Node; right: Node; implicit: boolean }
  | { type: 'div'; left: Node; right: Node }
  | { type: 'pow'; base: Node; exp: Node }
  | { type: 'group'; inner: Node };

export type RelOp = '<' | '<=' | '>' | '>=' | '=';

/** A chain like `a < b <= c`: parts.length === ops.length + 1. */
export interface Statement {
  parts: Node[];
  ops: RelOp[];
}

export function variablesIn(node: Node, into = new Set<string>()): Set<string> {
  switch (node.type) {
    case 'num':
      break;
    case 'var':
      into.add(node.name);
      break;
    case 'neg':
      variablesIn(node.arg, into);
      break;
    case 'group':
      variablesIn(node.inner, into);
      break;
    case 'pow':
      variablesIn(node.base, into);
      variablesIn(node.exp, into);
      break;
    default:
      variablesIn(node.left, into);
      variablesIn(node.right, into);
  }
  return into;
}

export function containsNode(node: Node, pred: (n: Node) => boolean): boolean {
  if (pred(node)) return true;
  switch (node.type) {
    case 'num':
    case 'var':
      return false;
    case 'neg':
      return containsNode(node.arg, pred);
    case 'group':
      return containsNode(node.inner, pred);
    case 'pow':
      return containsNode(node.base, pred) || containsNode(node.exp, pred);
    default:
      return containsNode(node.left, pred) || containsNode(node.right, pred);
  }
}
