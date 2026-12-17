import { defineCommand } from 'citty'
import { consola } from 'consola'
import { execa } from 'execa'
import { readFile } from 'node:fs/promises'
import { join } from 'pathe'
import { applyDatabaseMigrations, applyDatabaseQueries, createDrizzleClient } from '@nuxthub/core/db'
import { getBuildDir } from '../../utils/db.mjs'
import { loadDotenv, dotenvArg } from '../../utils/dotenv.mjs'

export default defineCommand({
  meta: {
    name: 'migrate',
    description: 'Apply database migrations to the database.'
  },
  args: {
    cwd: {
      type: 'option',
      description: 'The directory to run the command in.',
      required: false
    },
    dotenv: dotenvArg,
    verbose: {
      alias: 'v',
      type: 'boolean',
      description: 'Show verbose output.',
      required: false
    }
  },
  async run({ args }) {
    if (args.verbose) {
      // Set log level to debug
      consola.level = 4
    }
    const cwd = args.cwd || process.cwd()
    await loadDotenv({ cwd, dotenv: args.dotenv })
    consola.info('Ensuring database migrations are available...')
    await execa({
      stdio: 'pipe',
      preferLocal: true,
      cwd
    })`nuxt prepare`
    consola.info('Applying database migrations...')
    const hubConfig = JSON.parse(await readFile(join(await getBuildDir(cwd), 'hub/db/config.json'), 'utf-8'))
    consola.info(`Database: \`${hubConfig.db.dialect}\` with \`${hubConfig.db.driver}\` driver`)
    const url = hubConfig.db.connection?.uri || hubConfig.db.connection?.url
    if (url) consola.debug(`Database connection: \`${url}\``)
    const hubDir = join(cwd, hubConfig.dir)
    const db = await createDrizzleClient(hubConfig.db, hubDir)
    const migrationsApplied = await applyDatabaseMigrations(hubConfig, db)
    if (migrationsApplied === false) {
      process.exit(1)
    }
    const queriesApplied = await applyDatabaseQueries(hubConfig, db)
    if (queriesApplied === false) {
      process.exit(1)
    }
    await db.$client?.end?.()
  }
})
