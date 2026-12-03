import type { Nuxt } from '@nuxt/schema'
import { defu } from 'defu'
import { logger, createResolver, getNitroVersion } from '@nuxt/kit'

const log = logger.withTag('nuxt:hub')

export function logWhenReady(nuxt: Nuxt, message: string, type: 'info' | 'warn' | 'error' = 'info') {
  if (nuxt.options._prepare) {
    return
  }
  if (nuxt.options.dev) {
    nuxt.hooks.hookOnce('modules:done', () => {
      log[type](message)
    })
  } else {
    log[type](message)
  }
}

export const { resolve, resolvePath } = createResolver(import.meta.url)

/**
 * Mount a storage in Nitro, `devStorage` also mounts it in development on Nitro v2.
 * Nitro v3 renamed `storage` to `kv` and deprecated `devStorage`, its dev server mounts `kv` as well.
 */
export function addNitroStorage(nuxt: Nuxt, mount: string, config: Record<string, any>, { devStorage = false } = {}) {
  if (getNitroVersion(nuxt) === 3) {
    const nitro = nuxt.options.nitro as { kv?: Record<string, any> }
    nitro.kv ||= {}
    // Nitro v3 lets `kv` replace a mount the user still declares in the deprecated `storage`, so merge it here
    nitro.kv[mount] = defu(nitro.kv[mount], nuxt.options.nitro.storage?.[mount], config)
    return
  }
  nuxt.options.nitro.storage ||= {}
  nuxt.options.nitro.storage[mount] = defu(nuxt.options.nitro.storage[mount], config)
  if (devStorage) {
    nuxt.options.nitro.devStorage ||= {}
    nuxt.options.nitro.devStorage[mount] = defu(nuxt.options.nitro.devStorage[mount], config)
  }
}

type WranglerBindingType = 'd1_databases' | 'r2_buckets' | 'kv_namespaces' | 'hyperdrive'

export function addWranglerBinding(nuxt: Nuxt, type: WranglerBindingType, binding: { binding: string, [key: string]: any }) {
  nuxt.options.nitro.cloudflare ||= {}
  nuxt.options.nitro.cloudflare.wrangler ||= {}
  nuxt.options.nitro.cloudflare.wrangler[type] ||= []
  const existing = nuxt.options.nitro.cloudflare.wrangler[type] as Array<{ binding: string }>
  if (!existing.some(b => b.binding === binding.binding)) {
    (existing as any[]).push(binding)
  }
}
