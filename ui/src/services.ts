export const serviceIds = ['overview', 'branches', 'functions', 'storage', 'advisors'] as const;
export type ServiceId = (typeof serviceIds)[number];

/** Icon names understood by the host's native Explorer rows. */
export const serviceIcons: Record<ServiceId, string> = {
    overview: 'overview',
    branches: 'branches',
    functions: 'functions',
    storage: 'storage',
    advisors: 'security',
};

export function isServiceId(value: unknown): value is ServiceId {
    return typeof value === 'string' && (serviceIds as readonly string[]).includes(value);
}
