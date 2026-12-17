import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
// @ts-expect-error plain .mjs CLI helper
import { getBuildDir, getTsconfigAliases } from '../cli/utils/db.mjs'

describe('cli buildDir resolution', () => {
  let cwd: string

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'nuxthub-cli-'))
  })

  afterEach(async () => {
    await rm(cwd, { recursive: true, force: true })
  })

  it('defaults to .nuxt when no buildDir is configured', async () => {
    await writeFile(join(cwd, 'nuxt.config.ts'), 'export default {}\n')
    expect(await getBuildDir(cwd)).toBe(join(cwd, '.nuxt'))
  })

  it('honours a custom buildDir from nuxt.config', async () => {
    await writeFile(join(cwd, 'nuxt.config.ts'), `export default { buildDir: 'nuxt-build' }\n`)
    expect(await getBuildDir(cwd)).toBe(join(cwd, 'nuxt-build'))
  })

  it('reads tsconfig aliases from the custom buildDir', async () => {
    await writeFile(join(cwd, 'nuxt.config.ts'), `export default { buildDir: 'nuxt-build' }\n`)
    await mkdir(join(cwd, 'nuxt-build'), { recursive: true })
    await writeFile(join(cwd, 'nuxt-build/tsconfig.json'), JSON.stringify({
      compilerOptions: { paths: { '#shared': ['../shared'] } }
    }))
    const alias = await getTsconfigAliases(await getBuildDir(cwd))
    expect(alias['#shared']).toBe(join(cwd, 'shared'))
  })
})
