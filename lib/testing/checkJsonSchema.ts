import { type Document, ObjectId } from 'mongodb'

// Nur für Tests: prüft ein Dokument gegen ein $jsonSchema, ohne laufende Datenbank.
// Kleiner Nachbau der in schema.ts verwendeten Schlüsselwörter (bsonType, required, properties,
// patternProperties, additionalProperties, enum, pattern, minLength, items).
// Rückgabe: Liste der Verstösse, leer = gültig.

function bsonTypesOf(v: unknown): string[] {
  if (v === null) return ['null']
  if (v instanceof Date) return ['date']
  if (v instanceof ObjectId) return ['objectId']
  if (Array.isArray(v)) return ['array']
  if (typeof v === 'boolean') return ['bool']
  if (typeof v === 'number') return Number.isInteger(v) ? ['number', 'int', 'double'] : ['number', 'double']
  if (typeof v === 'string') return ['string']
  return ['object']
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof ObjectId)

export function checkJsonSchema(schema: Document, value: unknown, path = '$'): string[] {
  if (schema.bsonType) {
    const wanted = [schema.bsonType].flat() as string[]
    if (!bsonTypesOf(value).some((t) => wanted.includes(t))) return [`${path}: erwartet ${wanted.join('|')}`]
  }

  const errors: string[] = []
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: nicht in ${JSON.stringify(schema.enum)}`)

  if (typeof value === 'string') {
    if (schema.minLength && value.length < schema.minLength) errors.push(`${path}: zu kurz`)
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: Muster ${schema.pattern}`)
  }

  if (Array.isArray(value) && schema.items) {
    value.forEach((v, i) => errors.push(...checkJsonSchema(schema.items, v, `${path}[${i}]`)))
  }

  if (isPlainObject(value)) {
    for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${path}.${key}: fehlt`)

    for (const [key, v] of Object.entries(value)) {
      const keyPath = `${path}.${key}`
      if (schema.properties?.[key]) {
        errors.push(...checkJsonSchema(schema.properties[key], v, keyPath))
        continue
      }
      const pattern = Object.keys(schema.patternProperties ?? {}).find((p) => new RegExp(p).test(key))
      if (pattern) errors.push(...checkJsonSchema(schema.patternProperties[pattern], v, keyPath))
      else if (schema.additionalProperties === false) errors.push(`${keyPath}: nicht erlaubt`)
      else if (typeof schema.additionalProperties === 'object') {
        errors.push(...checkJsonSchema(schema.additionalProperties, v, keyPath))
      }
    }
  }
  return errors
}
