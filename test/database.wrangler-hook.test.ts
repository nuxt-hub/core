import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { loadNuxt } from '@nuxt/kit'
import hubModule from '../src/module'
import { cloudflareHooks } from '../src/hosting/cloudflare'

const hookCount = () => (cloudflareHooks as unknown as { _hooks: Record<string, unknown[] | undefined> })._hooks['wrangler:config']?.length ?? 0

describe('wrangler:config hook', () => {
  it('is removed when Nuxt closes, so dev restarts do not accumulate hooks', async () => {
    // The root must sit inside the repo to resolve `nuxt`; the hub dir sits outside it so no .gitignore entry is written
    const cwd = await mkdtemp(join(fileURLToPath(new URL('./fixtures', import.meta.url)), '.tmp-hook-'))
    const dir = await mkdtemp(join(tmpdir(), 'nuxthub-hook-'))
    try {
      for (let i = 0; i < 2; i++) {
        const nuxt = await loadNuxt({
          cwd,
          dev: true,
          ready: true,
          overrides: {
            modules: [hubModule],
            hub: { dir, db: { dialect: 'sqlite', driver: 'd1', connection: { databaseId: 'test-db-id' } } }
          }
        })
        expect(hookCount()).toBe(1)
        await nuxt.close()
        expect(hookCount()).toBe(0)
      }
    } finally {
      await rm(cwd, { recursive: true, force: true })
      await rm(dir, { recursive: true, force: true })
    }
  })
})
