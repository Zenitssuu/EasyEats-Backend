// Hexagonal dependency rules shared by every service under services/<name>/src.
// Modeled on the dependency matrix used in career-prism-v2. Violations are architecture bugs, not lint noise.
/** @type {import('dependency-cruiser').IConfiguration} */
const SVC = '^services/[^/]+/src';

module.exports = {
  forbidden: [
    {
      name: 'domains-are-pure',
      comment: 'core/domains may import only itself and zod',
      severity: 'error',
      from: { path: `${SVC}/core/domains` },
      to: { pathNot: [`${SVC}/core/domains`, '(^|/)node_modules/zod(/|$)'] },
    },
    {
      name: 'inbound-ports-only-domains',
      comment: 'inbound ports describe what callers may ask, using domain types only',
      severity: 'error',
      from: { path: `${SVC}/core/ports/inbound` },
      to: { path: `${SVC}/`, pathNot: [`${SVC}/core/domains`, `${SVC}/core/ports/inbound`] },
    },
    {
      name: 'outbound-ports-only-domains',
      comment: 'outbound ports describe what the service needs, using domain types only',
      severity: 'error',
      from: { path: `${SVC}/core/ports/outbound` },
      to: { path: `${SVC}/`, pathNot: [`${SVC}/core/domains`, `${SVC}/core/ports/outbound`] },
    },
    {
      name: 'services-stay-in-core',
      comment: 'services import domains, ports, and the OpenTelemetry API only',
      severity: 'error',
      from: { path: `${SVC}/core/services` },
      to: { path: `${SVC}/(adapters|cmd)` },
    },
    {
      name: 'services-no-drivers-no-kit',
      comment: 'no ORM, HTTP framework, AWS SDK, or @easyeats/* package inside core services',
      severity: 'error',
      from: { path: `${SVC}/core/services` },
      to: {
        path: '^node_modules/',
        pathNot: ['^node_modules/@opentelemetry/api(/|$)', '^node_modules/zod(/|$)'],
      },
    },
    {
      name: 'primary-never-secondary',
      severity: 'error',
      from: { path: `${SVC}/adapters/primary` },
      to: { path: `${SVC}/adapters/secondary` },
    },
    {
      name: 'primary-holds-inbound-ports-only',
      comment: 'handlers, consumers and relays depend on inbound ports; cmd does the wiring',
      severity: 'error',
      from: { path: `${SVC}/adapters/primary` },
      to: {
        path: `${SVC}/core/(services|ports/outbound)`,
        pathNot: `${SVC}/core/ports/outbound/logger\\.port\\.ts$`,
      },
    },
    {
      name: 'secondary-implements-outbound-only',
      severity: 'error',
      from: { path: `${SVC}/adapters/secondary` },
      to: { path: `${SVC}/(adapters/primary|core/services|core/ports/inbound)` },
    },
    {
      name: 'adapters-do-not-cross',
      comment: 'one adapter directory never imports another',
      severity: 'error',
      from: { path: `^services/([^/]+)/src/adapters/(primary|secondary)/([^/]+)/` },
      to: {
        path: `^services/$1/src/adapters/(primary|secondary)/([^/]+)/`,
        pathNot: `^services/$1/src/adapters/$2/$3/`,
      },
    },
    {
      name: 'no-cross-service-imports',
      comment: 'services never import each other; they talk through HTTP/RPC or events',
      severity: 'error',
      from: { path: '^services/([^/]+)/' },
      to: { path: '^services/', pathNot: '^services/$1/' },
    },
    {
      name: 'packages-are-not-services',
      comment: 'shared packages must not depend on any service',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^services/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['/gen/', '^legacy-monolith/', '\\.d\\.ts$'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    builtInModules: { add: ['bun', 'bun:test', 'bun:sqlite', 'bun:ffi'] },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['bun', 'import', 'default'] },
    preserveSymlinks: true,
    reporterOptions: { text: { highlightFocused: true } },
  },
};
