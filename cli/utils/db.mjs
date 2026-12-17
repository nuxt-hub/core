import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'pathe'
import { loadNuxtConfig } from '@nuxt/kit'
import { createStorage } from 'unstorage'
import fsDriver from 'unstorage/drivers/fs'

let _storage
export function useMigrationsStorage() {
  if (!_storage) {
    const cwd = process.cwd()
    const migrationsDir = join(cwd, 'server/db/migrations')
    _storage = createStorage({
      driver: fsDriver({
        base: migrationsDir,
        ignore: ['.DS_Store']
      })
    })
  }
  return _storage
}

export async function getMigrationFiles() {
  const fileKeys = await useMigrationsStorage().getKeys()
  return fileKeys.filter(file => file.endsWith('.sql'))
}

export async function getNextMigrationNumber() {
  const files = await getMigrationFiles()
  const lastSequentialMigrationNumber = files
    .map(file => file.split('_')[0])
    .map(num => Number.parseInt(num, 10))
    .sort((a, b) => a - b)
    .pop() ?? 0

  return (lastSequentialMigrationNumber + 1).toString().padStart(4, '0')
}

/**
 * Quote a SQL identifier using the correct syntax for the given dialect.
 * PostgreSQL uses double quotes, MySQL and SQLite use backticks.
 */
export function quoteIdentifier(name, dialect) {
  if (dialect === 'postgresql') {
    return `"${name}"`
  }
  return `\`${name}\``
}

function resolveWithExtensions(path) {
  if (existsSync(path)) return path
  for (const ext of ['.mjs', '.js', '.ts', '.mts', '.json']) {
    if (existsSync(path + ext)) return path + ext
  }
  return path
}

/**
 * Resolve the Nuxt build directory, honouring a custom `buildDir` in nuxt.config.
 * Falls back to `<cwd>/.nuxt` when the config cannot be loaded.
 */
export async function getBuildDir(cwd) {
  try {
    // The CLI loads env files itself (see --dotenv)
    const config = await loadNuxtConfig({ cwd, dotenv: false })
    return resolve(cwd, config.buildDir || '.nuxt')
  } catch {
    return join(cwd, '.nuxt')
  }
}

export async function getTsconfigAliases(buildDir) {
  try {
    const tsconfig = JSON.parse(await readFile(join(buildDir, 'tsconfig.json'), 'utf-8'))
    const paths = tsconfig.compilerOptions?.paths || {}
    const alias = {}
    for (const [key, values] of Object.entries(paths)) {
      const resolvedPath = key.endsWith('/*') ? values[0].replace(/\/\*$/, '') : values[0]
      alias[key.replace(/\/\*$/, '')] = resolveWithExtensions(resolve(buildDir, resolvedPath))
    }
    return alias
  } catch {
    return {}
  }
}
