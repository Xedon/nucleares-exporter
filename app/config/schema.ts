import { z } from 'zod'

export const ConfigSchema = z.object({
  simulatorApiUrl: z.string().url(),
  exporterPort: z.number().int().min(1).max(65535),
  simulatorTimeout: z.number().int().positive().default(5000),
  scrapeTimeout: z.number().int().positive().default(10000),
  failOnError: z.boolean().default(true),
  logLevel: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  logFormat: z.enum(['json', 'pretty']).default('json'),
})

export type Config = z.infer<typeof ConfigSchema>
