// A small JSON Schema validator covering only the keywords data/crawlers.schema.json uses,
// so the tests need no dependencies. It throws on a keyword it does not know, so the
// schema cannot quietly grow beyond what is checked.
const KNOWN = new Set([
  "$schema", "$id", "$defs", "$ref", "title", "description", "type", "items", "properties",
  "required", "additionalProperties", "enum", "pattern", "minItems", "uniqueItems", "minLength",
]);

export function validate(schema, value) {
  const errors = [];
  check(schema, value, "$", schema, errors);
  return errors;
}

function check(node, value, path, rootSchema, errors) {
  for (const key of Object.keys(node)) if (!KNOWN.has(key)) throw new Error(`Schema keyword not supported by the test validator: ${key}`);
  if (node.$ref) {
    const target = node.$ref.replace(/^#\//, "").split("/").reduce((o, k) => o[k], rootSchema);
    check(target, value, path, rootSchema, errors);
  }
  if (node.type !== undefined) {
    const types = Array.isArray(node.type) ? node.type : [node.type];
    if (!types.some((t) => isType(t, value))) {
      errors.push(`${path}: expected ${types.join(" or ")}`);
      return;
    }
  }
  if (node.enum && !node.enum.some((v) => v === value)) errors.push(`${path}: ${JSON.stringify(value)} is not one of ${node.enum.join(", ")}`);
  if (typeof value === "string") {
    if (node.minLength !== undefined && value.length < node.minLength) errors.push(`${path}: shorter than ${node.minLength}`);
    if (node.pattern && !new RegExp(node.pattern).test(value)) errors.push(`${path}: does not match ${node.pattern}`);
  }
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) errors.push(`${path}: fewer than ${node.minItems} items`);
    if (node.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) errors.push(`${path}: items are not unique`);
    if (node.items) value.forEach((v, i) => check(node.items, v, `${path}[${i}]`, rootSchema, errors));
  }
  if (isType("object", value)) {
    for (const key of node.required ?? []) if (!(key in value)) errors.push(`${path}: missing ${key}`);
    for (const [key, v] of Object.entries(value)) {
      if (node.properties && key in node.properties) check(node.properties[key], v, `${path}.${key}`, rootSchema, errors);
      else if (node.additionalProperties === false) errors.push(`${path}: unexpected property ${key}`);
    }
  }
}

function isType(type, value) {
  switch (type) {
    case "object": return value !== null && typeof value === "object" && !Array.isArray(value);
    case "array": return Array.isArray(value);
    case "string": return typeof value === "string";
    case "boolean": return typeof value === "boolean";
    case "null": return value === null;
    case "integer": return Number.isInteger(value);
    case "number": return typeof value === "number";
    default: throw new Error(`Unknown type ${type}`);
  }
}
