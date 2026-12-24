import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

// Component and rule tests live in tests/. src/app/lib/questionTime.spec.ts runs on node:test.
export default mergeConfig(viteConfig, defineConfig({ test: { include: ['tests/**/*.test.{ts,tsx}'] } }))
